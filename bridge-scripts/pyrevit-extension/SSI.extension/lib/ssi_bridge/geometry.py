# -*- coding: utf-8 -*-
"""Calcul des positions d'implantation — la seule part du pont sans Revit.

C'est ici que se joue le partage annoncé par le prompt de l'Agent 5 : il donne
les **règles** (grille régulière, retrait des murs, écartement maximal), le
script calcule les **coordonnées** à partir du contour réel du local. Un agent
ne peut pas savoir qu'un local est en L, qu'un poteau occupe un angle, ou que
le contour n'est pas rectangulaire — il ne voit pas la maquette.

Ce module ne dépend d'aucune API Revit : il travaille sur des listes de
couples. C'est délibéré, et ce n'est pas une coquetterie — c'est ce qui rend
la partie la plus délicate du placement éprouvable sur un poste sans Revit
(voir ``bridge-scripts/tests/test_geometry.py``).

**Unités** : toutes les longueurs d'un même appel doivent être exprimées dans
la même unité. Le module ne convertit rien ; l'appelant travaille en pieds,
comme l'API Revit.
"""

import math


# ─────────────────────────────────────────────────────────────────────────
#  Polygone
# ─────────────────────────────────────────────────────────────────────────

def bbox(polygon):
    """Rectangle englobant : ``(x_min, y_min, x_max, y_max)``."""
    xs = [point[0] for point in polygon]
    ys = [point[1] for point in polygon]
    return (min(xs), min(ys), max(xs), max(ys))


def contains(polygon, point):
    """Le point est-il à l'intérieur du polygone ? (lancer de rayon)

    Un point exactement sur une arête est indécidable en flottant ; on ne
    cherche pas à trancher ce cas, le retrait des murs l'écarte en pratique.
    """
    x, y = point[0], point[1]
    dedans = False
    count = len(polygon)

    for index in range(count):
        ax, ay = polygon[index][0], polygon[index][1]
        bx, by = polygon[(index + 1) % count][0], polygon[(index + 1) % count][1]

        if (ay > y) != (by > y):
            # Abscisse de l'intersection du rayon horizontal avec l'arête.
            traverse = ax + (y - ay) * (bx - ax) / (by - ay)
            if x < traverse:
                dedans = not dedans

    return dedans


def distance_to_boundary(polygon, point):
    """Distance du point au contour, qu'il soit dedans ou dehors.

    Sert à rattacher une porte à un local : une porte est **dans le mur**,
    donc ni franchement dedans ni franchement dehors. Le test d'appartenance
    ne suffit pas, la proximité si.
    """
    plus_court = None
    count = len(polygon)

    for index in range(count):
        distance = _point_to_segment(point, polygon[index], polygon[(index + 1) % count])
        if plus_court is None or distance < plus_court:
            plus_court = distance

    return plus_court


def _point_to_segment(point, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    longueur = dx * dx + dy * dy

    if longueur == 0:
        return math.hypot(point[0] - a[0], point[1] - a[1])

    # Projection sur le segment, bornée à ses extrémités.
    t = ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / longueur
    t = max(0.0, min(1.0, t))
    return math.hypot(point[0] - (a[0] + t * dx), point[1] - (a[1] + t * dy))


def area(polygon):
    """Aire par la formule du lacet, toujours positive."""
    total = 0.0
    count = len(polygon)
    for index in range(count):
        ax, ay = polygon[index][0], polygon[index][1]
        bx, by = polygon[(index + 1) % count][0], polygon[(index + 1) % count][1]
        total += ax * by - bx * ay
    return abs(total) / 2.0


def centroid(polygon):
    """Centre de gravité, ou centre du rectangle englobant si l'aire est nulle."""
    if area(polygon) <= 0:
        x0, y0, x1, y1 = bbox(polygon)
        return ((x0 + x1) / 2.0, (y0 + y1) / 2.0)

    cx = cy = 0.0
    total = 0.0
    count = len(polygon)
    for index in range(count):
        ax, ay = polygon[index][0], polygon[index][1]
        bx, by = polygon[(index + 1) % count][0], polygon[(index + 1) % count][1]
        croix = ax * by - bx * ay
        total += croix
        cx += (ax + bx) * croix
        cy += (ay + by) * croix

    if total == 0:
        x0, y0, x1, y1 = bbox(polygon)
        return ((x0 + x1) / 2.0, (y0 + y1) / 2.0)

    return (cx / (3.0 * total), cy / (3.0 * total))


# ─────────────────────────────────────────────────────────────────────────
#  Grille régulière
# ─────────────────────────────────────────────────────────────────────────

class GridResult(object):
    """Positions calculées, et ce que le calcul a à dire au projeteur."""

    def __init__(self, points, spacing, error=None, warning=None):
        self.points = points
        #: Écartement effectif entre deux positions voisines.
        self.spacing = spacing
        #: Renseigné quand aucune position n'a pu être calculée.
        self.error = error
        #: Renseigné quand les positions existent mais contredisent une règle.
        self.warning = warning


def regular_grid(polygon, count, wall_distance=0.0, max_spacing=None):
    """``count`` positions réparties régulièrement dans le polygone.

    Le retrait des murs restreint le rectangle englobant ; chaque position
    candidate est ensuite testée **contre le contour réel**, ce qui écarte
    d'office le creux d'un local en L ou d'un local en U.

    Deux refus explicites, et aucun repli silencieux :

    * un retrait qui ne laisse aucune place rend une erreur — poser malgré
      tout un équipement à 5 cm d'un mur donnerait un plan infaisable ;
    * une grille qui n'arrive pas à loger ``count`` positions dans le contour
      rend une erreur nommant ce qu'elle a pu placer, plutôt que d'en rendre
      moins sans le dire.

    ``max_spacing`` n'est **pas** utilisé pour ajouter des positions : la
    quantité est une décision de l'Agent 4 relayée par l'Agent 5. Le
    dépassement est signalé, il n'est pas corrigé — le script ne décide pas
    du nombre de détecteurs d'un local.
    """
    if count <= 0:
        return GridResult([], None)

    x0, y0, x1, y1 = bbox(polygon)
    x0 += wall_distance
    y0 += wall_distance
    x1 -= wall_distance
    y1 -= wall_distance

    if x1 <= x0 or y1 <= y0:
        return GridResult(
            [], None,
            error=u"Le retrait de {0:.2f} ne laisse aucune surface utile dans ce "
                  u"local.".format(wall_distance),
        )

    largeur = x1 - x0
    hauteur = y1 - y0

    # On densifie jusqu'à loger `count` positions dans le contour réel : sur
    # un local concave, une part des positions candidates tombe dehors.
    for essai in range(0, 8):
        colonnes, lignes = _grid_shape(count + essai, largeur, hauteur)
        candidats = _cell_centers(x0, y0, largeur, hauteur, colonnes, lignes)
        dedans = [point for point in candidats if contains(polygon, point)]
        if len(dedans) >= count:
            retenus = _spread(dedans, count)
            ecart = _closest_spacing(retenus)
            avertissement = None
            if max_spacing and ecart and ecart > max_spacing:
                avertissement = (
                    u"Écartement effectif de {0:.2f} pour un maximum de {1:.2f} : "
                    u"la quantité demandée ne couvre pas le local. La quantité est "
                    u"une décision de l'Agent 5, le script ne l'augmente pas."
                ).format(ecart, max_spacing)
            return GridResult(retenus, ecart, warning=avertissement)

    return GridResult(
        [], None,
        error=u"Impossible de loger {0} position(s) dans le contour du local en "
              u"respectant un retrait de {1:.2f}.".format(count, wall_distance),
    )


def _grid_shape(count, largeur, hauteur):
    """Nombre de colonnes et de lignes, au plus proche des proportions du local."""
    if hauteur <= 0:
        return (count, 1)
    ratio = float(largeur) / float(hauteur)
    colonnes = max(1, int(round(math.sqrt(count * ratio))))
    lignes = max(1, int(math.ceil(float(count) / colonnes)))
    return (colonnes, lignes)


def _cell_centers(x0, y0, largeur, hauteur, colonnes, lignes):
    """Centres des mailles — pas les nœuds : un détecteur ne se pose pas au mur."""
    pas_x = largeur / float(colonnes)
    pas_y = hauteur / float(lignes)
    return [
        (x0 + (colonne + 0.5) * pas_x, y0 + (ligne + 0.5) * pas_y)
        for ligne in range(lignes)
        for colonne in range(colonnes)
    ]


def _spread(points, count):
    """``count`` positions prises régulièrement dans la liste.

    Prendre les ``count`` premières les tasserait dans un coin quand la grille
    a dû être densifiée pour contourner une concavité.
    """
    if count >= len(points):
        return points
    if count == 1:
        return [points[len(points) // 2]]
    pas = float(len(points) - 1) / float(count - 1)
    return [points[int(round(index * pas))] for index in range(count)]


def _closest_spacing(points):
    """Distance entre les deux positions les plus proches."""
    if len(points) < 2:
        return None
    plus_court = None
    for index, point in enumerate(points):
        for autre in points[index + 1:]:
            distance = math.hypot(point[0] - autre[0], point[1] - autre[1])
            if plus_court is None or distance < plus_court:
                plus_court = distance
    return plus_court


# ─────────────────────────────────────────────────────────────────────────
#  Position rapportée à une ouverture
# ─────────────────────────────────────────────────────────────────────────

def offset_into(polygon, origin, direction, distance):
    """Point à ``distance`` de ``origin``, du côté intérieur du polygone.

    Sert aux déclencheurs manuels et aux indicateurs d'action, posés près
    d'une porte. Le sens de la normale d'une porte n'est pas fiable — il
    dépend du sens de pose de la famille — donc on essaie les deux et on
    retient celui qui tombe dans le local. Aucun des deux, et c'est ``None`` :
    poser un déclencheur manuel dans le couloir d'à côté serait pire que de
    signaler qu'on n'a pas su.
    """
    norme = math.hypot(direction[0], direction[1])
    if norme == 0:
        return None

    ux, uy = direction[0] / norme, direction[1] / norme
    for signe in (1.0, -1.0):
        candidat = (origin[0] + signe * ux * distance, origin[1] + signe * uy * distance)
        if contains(polygon, candidat):
            return candidat
    return None
