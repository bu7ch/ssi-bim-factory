# -*- coding: utf-8 -*-
"""Contrôles du calcul d'implantation.

C'est la seule part du pont qui se vérifie sans Revit, et c'est la plus
délicate : elle décide où se posent les équipements sur un plan signé.

    python3 bridge-scripts/tests/test_geometry.py
"""

import math
import os
import sys

sys.path.insert(0, os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    os.pardir, "pyrevit-extension", "SSI.extension", "lib",
))

from ssi_bridge import geometry  # noqa: E402

ECHECS = []

# Local rectangulaire de 20 × 10.
RECTANGLE = [(0, 0), (20, 0), (20, 10), (0, 10)]

# Local en L : le quart supérieur droit est creusé.
FORME_L = [(0, 0), (20, 0), (20, 5), (10, 5), (10, 10), (0, 10)]


def verifie(condition, intitule, detail=""):
    print(u"  {0} {1}{2}".format(
        u"ok   " if condition else u"ÉCHEC",
        intitule,
        u" — {0}".format(detail) if detail and not condition else u"",
    ))
    if not condition:
        ECHECS.append(intitule)


def main():
    # ── Contour ──────────────────────────────────────────────────────────
    verifie(geometry.area(RECTANGLE) == 200, u"aire du rectangle")
    verifie(abs(geometry.area(FORME_L) - 150) < 1e-9, u"aire du local en L")
    verifie(geometry.contains(RECTANGLE, (10, 5)), u"un point central est dedans")
    verifie(not geometry.contains(RECTANGLE, (25, 5)), u"un point au-delà est dehors")
    verifie(not geometry.contains(FORME_L, (15, 8)),
            u"le creux du L est bien hors du local")
    verifie(geometry.contains(FORME_L, (15, 2)), u"la branche basse du L est dedans")

    # ── Grille régulière ─────────────────────────────────────────────────
    grille = geometry.regular_grid(RECTANGLE, 4, wall_distance=0.5)
    verifie(len(grille.points) == 4, u"quatre positions demandées, quatre rendues",
            len(grille.points))
    verifie(all(geometry.contains(RECTANGLE, point) for point in grille.points),
            u"toutes les positions sont dans le local")
    verifie(all(0.5 <= p[0] <= 19.5 and 0.5 <= p[1] <= 9.5 for p in grille.points),
            u"le retrait des murs est respecté", grille.points)

    seule = geometry.regular_grid(RECTANGLE, 1, wall_distance=0.5)
    verifie(len(seule.points) == 1, u"une seule position demandée")
    verifie(4 <= seule.points[0][0] <= 16 and 2 <= seule.points[0][1] <= 8,
            u"la position unique est centrale", seule.points)

    # Le creux du L doit être évité, et la densification doit quand même
    # fournir le compte demandé.
    en_l = geometry.regular_grid(FORME_L, 6, wall_distance=0.5)
    verifie(len(en_l.points) == 6, u"local en L : six positions rendues",
            len(en_l.points))
    verifie(all(geometry.contains(FORME_L, point) for point in en_l.points),
            u"local en L : aucune position dans le creux", en_l.points)

    # ── Refus explicites ─────────────────────────────────────────────────
    etroit = geometry.regular_grid([(0, 0), (1, 0), (1, 1), (0, 1)], 2, wall_distance=0.6)
    verifie(etroit.points == [], u"retrait plus large que le local : aucune position")
    verifie(etroit.error is not None and u"retrait" in etroit.error,
            u"… et le motif nomme le retrait", etroit.error)

    # ── Écartement maximal : signalé, jamais corrigé ─────────────────────
    trop_espace = geometry.regular_grid(RECTANGLE, 2, wall_distance=0.5, max_spacing=3)
    verifie(len(trop_espace.points) == 2,
            u"écartement dépassé : la quantité demandée est respectée")
    verifie(trop_espace.warning is not None,
            u"… et le dépassement est signalé", trop_espace.warning)
    verifie(u"ne l'augmente pas" in (trop_espace.warning or u""),
            u"… en disant que le script ne décide pas de la quantité")

    tenu = geometry.regular_grid(RECTANGLE, 4, wall_distance=0.5, max_spacing=20)
    verifie(tenu.warning is None, u"écartement tenu : aucun avertissement")

    # ── Décalage vers l'intérieur ────────────────────────────────────────
    # Porte au milieu du mur bas, normale orientée vers l'extérieur : le
    # point retenu doit malgré tout tomber dans le local.
    dedans = geometry.offset_into(RECTANGLE, (10, 0.01), (0, -1), 1.0)
    verifie(dedans is not None, u"porte : une position intérieure est trouvée")
    verifie(dedans is not None and geometry.contains(RECTANGLE, dedans),
            u"porte : la position retenue est dans le local", dedans)

    hors = geometry.offset_into(RECTANGLE, (10, 5), (0, 0), 1.0)
    verifie(hors is None, u"direction nulle : aucune position inventée")

    loin = geometry.offset_into(RECTANGLE, (50, 50), (0, 1), 1.0)
    verifie(loin is None, u"porte hors du local : aucune position inventée")

    # ── Distance au contour : rattacher une porte à son local ────────────
    verifie(abs(geometry.distance_to_boundary(RECTANGLE, (10, 0)) - 0) < 1e-9,
            u"une porte posée sur le mur est à distance nulle du contour")
    verifie(abs(geometry.distance_to_boundary(RECTANGLE, (10, 5)) - 5) < 1e-9,
            u"le centre du local est à 5 du contour")
    verifie(abs(geometry.distance_to_boundary(RECTANGLE, (10, -0.4)) - 0.4) < 1e-9,
            u"une porte légèrement dehors reste proche du contour")
    verifie(geometry.distance_to_boundary(RECTANGLE, (60, 5)) > 30,
            u"une porte d'un autre local est loin")

    # ── Stabilité ────────────────────────────────────────────────────────
    a = geometry.regular_grid(FORME_L, 5, wall_distance=0.5).points
    b = geometry.regular_grid(FORME_L, 5, wall_distance=0.5).points
    verifie(a == b, u"deux appels identiques rendent les mêmes positions")

    print(u"\n  → {0}\n".format(
        u"geometry.py OK" if not ECHECS else u"{0} ÉCHEC(S)".format(len(ECHECS))))
    return 1 if ECHECS else 0


if __name__ == "__main__":
    sys.exit(main())
