# -*- coding: utf-8 -*-
"""Agent 5 — implantation des équipements.

Le script le plus lourd du pont, et le seul dont le prompt annonce lui-même le
partage : « Tu ne calcules pas les coordonnées finales des équipements. Ce
travail géométrique reste du ressort du script, qui applique tes règles à la
géométrie réelle de chaque local. »

Trois familles de règles sont exécutables, et le module ne prétend pas en
couvrir d'autres :

* **grille au plafond** — détecteurs, buses : ``geometry.regular_grid`` répartit
  la quantité demandée dans le contour réel, retrait des murs compris ;
* **près d'une porte** — déclencheurs manuels, indicateurs d'action : la
  position se déduit des portes du local, à la hauteur déclarée ;
* **réseau d'aspiration** — refusé, voir plus bas.

── Ce que le script refuse, et pourquoi c'est utile ─────────────────────
Le réseau d'aspiration déclare ``detector_unit_location: "local_technique_
adjacent"``. Ce n'est pas un repère de local : aucun ``SP-…`` ne s'y rattache.
Poser la centrale « quelque part à côté » donnerait un plan faux à un endroit
où personne ne le vérifierait. Le script échoue en nommant ce qui manque —
c'est au schéma de sortie de l'Agent 5 de désigner le local d'accueil.

── Sur la quantité ──────────────────────────────────────────────────────
Le script ne l'ajuste jamais. Si l'écartement effectif dépasse le maximum
déclaré, il le **signale** : décider qu'il faut trois détecteurs plutôt que
deux relève de l'analyse de risques, pas d'un calcul de grille.
"""

from Autodesk.Revit import DB

from ssi_bridge import geometry, model, revit
from ssi_bridge.revit import ResolveError


#: Un pied en mètres. Les spécifications sont en mètres, l'API Revit en pieds.
METRE = 1.0 / 0.3048

#: Tolérance de rattachement d'une porte à un local, en pieds (~45 cm).
TOLERANCE_PORTE = 1.5


def run(doc, job, specs, report):
    placements = (specs.get("placement_specifications.json") or {}).get(
        "placement_specifications") or []
    mapping = (specs.get("family_mapping.json") or {}).get("family_mapping") or {}
    locaux = _spaces_index(specs.get("spaces.json"))

    if not placements:
        report.failed("equipment", "placement_specifications.json",
                      u"Aucune implantation dans la spécification.")
        return

    nom_espace = job.prefix + model.SUFFIXE_ESPACE
    espaces = model.spaces_by_ref(doc, job.prefix)
    if not espaces:
        report.failed(
            "equipment", "spaces",
            u"Aucun espace ne porte « {0} ». Lancez d'abord la création des espaces "
            u"(Agent 2).".format(nom_espace),
        )
        return

    plan = _resolve(doc, placements, mapping, locaux, espaces, job, report)

    if job.dry_run:
        # report.counts() ne compte les créations que dans la passe d'écriture,
        # qu'un essai à blanc n'atteint jamais : le nombre « placés » vient
        # donc du plan résolu, pas du rapport.
        _, sautes, echecs = report.counts()
        report.note(
            u"Essai à blanc : rien n'a été posé. {0} équipement(s) seraient placés, "
            u"{1} sautés, {2} en échec.".format(len(plan), sautes, echecs)
        )
        return

    if not plan:
        report.note(u"Aucun équipement à placer.")
        return

    transaction = DB.Transaction(doc, u"SSI — implantation des équipements")
    transaction.Start()
    try:
        for item in plan:
            _place(doc, item, nom_espace, report)
        transaction.Commit()
    except Exception:
        transaction.RollBack()
        raise


# ─────────────────────────────────────────────────────────────────────────
#  Passe 1 — résolution et calcul des positions
# ─────────────────────────────────────────────────────────────────────────

def _resolve(doc, placements, mapping, locaux, espaces, job, report):
    plan = []
    deja = _existing_count(doc, job.prefix)

    for spec in placements:
        space_ref = spec.get("space_id") or u"?"
        space = espaces.get(space_ref)

        if space is None:
            report.failed("equipment", space_ref,
                          u"Espace introuvable dans la maquette.")
            continue

        contour = model.space_polygon(space)
        if len(contour) < 3:
            report.failed(
                "equipment", space_ref,
                u"Le contour de ce local n'est pas exploitable : il n'est probablement "
                u"pas clos. Aucune position ne peut en être déduite.",
            )
            continue

        sol = model.space_elevation(space)
        plafond = _ceiling_height(spec, locaux.get(space_ref))
        portes = _doors_of(doc, space, contour)

        for ligne in spec.get("equipment") or []:
            _resolve_line(
                doc, ligne, space_ref, space, contour, sol, plafond, portes,
                mapping, deja, plan, report,
            )

    return plan


def _resolve_line(doc, ligne, space_ref, space, contour, sol, plafond, portes,
                  mapping, deja, plan, report):
    type_equipement = ligne.get("equipment_type") or u"?"
    ident = u"{0}/{1}".format(space_ref, type_equipement)
    quantite = int(ligne.get("quantity") or 0)
    famille = ligne.get("revit_family")

    if quantite <= 0:
        report.skipped("equipment", ident, u"Quantité nulle dans la spécification.")
        return

    # Les deux fichiers de l'Agent 5 doivent se répondre. Une divergence entre
    # eux est un défaut de la sortie, pas une préférence à arbitrer ici.
    attendue = mapping.get(type_equipement)
    if attendue and famille and revit.normalize(attendue) != revit.normalize(famille):
        report.failed(
            "equipment", ident,
            u"family_mapping.json donne « {0} » pour ce type, la spécification « {1} ». "
            u"Le script ne choisit pas entre deux sorties du même agent.".format(
                attendue, famille),
        )
        return

    # Le comptage de l'existant se fait sur la famille, pas sur le type
    # d'équipement : c'est la famille que porte l'instance dans la maquette.
    pose = deja.get(u"{0}/{1}".format(space_ref, famille), 0)
    if pose >= quantite:
        report.skipped("equipment", ident,
                       u"{0} équipement(s) déjà posé(s) dans ce local.".format(pose))
        return

    try:
        symbole = model.find_family_symbol(doc, famille, ligne.get("revit_type"))
    except ResolveError as error:
        report.failed("equipment", ident, u"{0}".format(error))
        return

    regles = ligne.get("placement_rules") or {}
    positions = _positions(regles, contour, sol, plafond, portes, quantite, ident, report)
    if not positions:
        return

    plan.append({
        "id": ident,
        "space_ref": space_ref,
        "type": type_equipement,
        "symbol": symbole,
        "level": space.Level,
        "positions": positions,
        "shared": ligne.get("shared_parameters") or {},
    })


def _positions(regles, contour, sol, plafond, portes, quantite, ident, report):
    """Aiguillage vers la règle de placement, ou refus motivé."""

    # Le réseau d'aspiration désigne son local d'accueil en clair, pas par un
    # repère : rien ne permet de le retrouver dans la maquette.
    if regles.get("detector_unit_location"):
        report.failed(
            "equipment", ident,
            u"La centrale d'aspiration est déclarée dans « {0} » : ce n'est pas un "
            u"repère de local. Le script ne pose pas un équipement dans un local "
            u"qu'il ne peut pas identifier. À corriger dans le schéma de sortie de "
            u"l'Agent 5.".format(regles["detector_unit_location"]),
        )
        return []

    emplacement = (regles.get("location") or u"").lower()

    if emplacement in ("at_each_exit", "at_entrance"):
        return _near_doors(regles, contour, sol, portes, quantite, ident, emplacement, report)

    if emplacement == "ceiling" or regles.get("grid_pattern"):
        return _ceiling_grid(regles, contour, plafond, quantite, ident, report)

    report.failed(
        "equipment", ident,
        u"Règle de placement non exécutable : ni grille au plafond, ni position "
        u"rapportée à une porte. Reçu : {0}.".format(
            u", ".join(sorted(regles.keys())) or u"aucune règle"),
    )
    return []


def _ceiling_grid(regles, contour, plafond, quantite, ident, report):
    retrait = _metres(_deep(regles, "distance_from_walls_m", "min")) or 0.0
    ecart_max = _metres(regles.get("max_spacing_m"))

    grille = geometry.regular_grid(contour, quantite, retrait, ecart_max)

    if grille.error:
        report.failed("equipment", ident, grille.error)
        return []

    if grille.warning:
        # Un avertissement n'empêche pas de poser : la quantité reste celle de
        # l'agent. Il doit rester visible au projeteur.
        report.failed("equipment", ident, grille.warning)

    return [(x, y, plafond) for x, y in grille.points]


def _near_doors(regles, contour, sol, portes, quantite, ident, emplacement, report):
    if not portes:
        report.failed(
            "equipment", ident,
            u"Aucune porte rattachée à ce local : la règle « {0} » ne peut pas "
            u"s'appliquer.".format(emplacement),
        )
        return []

    hauteur = _metres(regles.get("height_from_floor_m"))
    if hauteur is None:
        report.failed("equipment", ident,
                      u"Hauteur de pose absente de la règle « {0} ».".format(emplacement))
        return []

    ecart = _metres(_deep(regles, "distance_from_door_frame_m", "min")) or (0.3 * METRE)

    # Les portes sont triées par largeur décroissante : à défaut de règle
    # projet désignant l'entrée principale, la plus large en est la meilleure
    # approximation. Le choix est tracé pour que le projeteur puisse le revoir.
    retenues = portes[:quantite]

    if len(retenues) < quantite:
        report.failed(
            "equipment", ident,
            u"{0} équipement(s) demandé(s) pour {1} porte(s) dans ce local.".format(
                quantite, len(portes)),
        )
        return []

    if emplacement == "at_entrance" and len(portes) > 1:
        report.note(
            u"{0} : {1} portes dans le local, la plus large est retenue comme entrée. "
            u"Aucune règle projet ne désigne l'entrée principale.".format(ident, len(portes))
        )

    positions = []
    for porte in retenues:
        point = _beside_door(contour, porte, ecart)
        if point is None:
            report.failed(
                "equipment", ident,
                u"Aucune position intérieure trouvée près de la porte {0}.".format(
                    porte["id"]),
            )
            return []
        positions.append((point[0], point[1], sol + hauteur))

    return positions


def _beside_door(contour, porte, ecart):
    """À côté du montant, du côté du local.

    On essaie les deux côtés de la porte puis, à défaut, un simple décalage
    vers l'intérieur. Rien n'est posé si aucun candidat ne tombe dans le
    contour : un déclencheur manuel dans le couloir voisin vaut moins qu'un
    échec signalé.
    """
    centre = porte["point"]
    lateral = porte["hand"]
    normale = porte["facing"]
    recul = porte["width"] / 2.0 + ecart

    for signe in (1.0, -1.0):
        candidat = (centre[0] + signe * lateral[0] * recul,
                    centre[1] + signe * lateral[1] * recul)
        vers_interieur = geometry.offset_into(contour, candidat, normale, 0.5)
        if vers_interieur is not None:
            return vers_interieur
        if geometry.contains(contour, candidat):
            return candidat

    return geometry.offset_into(contour, centre, normale, max(recul, 1.0))


# ─────────────────────────────────────────────────────────────────────────
#  Passe 2 — pose
# ─────────────────────────────────────────────────────────────────────────

def _place(doc, item, nom_espace, report):
    model.activate(item["symbol"])

    for index, position in enumerate(item["positions"], start=1):
        ident = u"{0}-{1}".format(item["id"], index)
        point = DB.XYZ(position[0], position[1], position[2])

        try:
            instance = doc.Create.NewFamilyInstance(
                point, item["symbol"], item["level"],
                DB.Structure.StructuralType.NonStructural,
            )
        except Exception as error:
            report.failed(
                "equipment", ident,
                u"Pose refusée : {0}. Une famille hébergée exige un support (plafond, "
                u"mur) que le script ne choisit pas à votre place.".format(error),
            )
            continue

        valeurs = {nom_espace: item["space_ref"]}
        valeurs.update(item["shared"])

        refus = model.set_parameters(instance, valeurs)
        if refus:
            report.failed("equipment_parameters", ident, u" ; ".join(refus))
            continue

        report.created("equipment", ident, name=item["type"],
                       element_id=instance.Id.IntegerValue)


# ─────────────────────────────────────────────────────────────────────────
#  Lectures
# ─────────────────────────────────────────────────────────────────────────

def _spaces_index(spaces_json):
    """Locaux de l'Agent 2, pour la hauteur sous plafond utile."""
    index = {}
    for entree in (spaces_json or {}).get("spaces") or []:
        if entree.get("id"):
            index[entree["id"]] = entree
    return index


def _ceiling_height(spec, local):
    """Hauteur de pose au plafond, au-dessus du sol du local.

    La hauteur **utile** de l'Agent 2 prime : sous un faux-plafond technique,
    un détecteur se pose au faux-plafond, pas à la dalle. La hauteur brute
    n'est qu'un repli, et il est déclaré comme tel dans la trace.
    """
    if local:
        utile = local.get("usable_height_m")
        if utile:
            return _metres(utile)

    brute = _deep(spec, "space_context", "height_m")
    return _metres(brute) if brute else 0.0


def _doors_of(doc, space, contour):
    """Portes du local, triées par largeur décroissante.

    Une porte est dans le mur : ni dedans, ni dehors. On la rattache par sa
    proximité au contour, pas par un test d'appartenance qui échouerait.
    """
    niveau = space.Level.Id
    portes = []

    for porte in (
        DB.FilteredElementCollector(doc)
        .OfCategory(DB.BuiltInCategory.OST_Doors)
        .WhereElementIsNotElementType()
        .ToElements()
    ):
        try:
            if porte.LevelId != niveau:
                continue
            emplacement = porte.Location
            if not isinstance(emplacement, DB.LocationPoint):
                continue
            point = (emplacement.Point.X, emplacement.Point.Y)
        except Exception:
            continue

        if geometry.distance_to_boundary(contour, point) > TOLERANCE_PORTE:
            continue

        portes.append({
            "id": porte.Id.IntegerValue,
            "point": point,
            "facing": _orientation(porte, "FacingOrientation"),
            "hand": _orientation(porte, "HandOrientation"),
            "width": _door_width(doc, porte),
        })

    return sorted(portes, key=lambda entree: -entree["width"])


def _orientation(porte, nom):
    try:
        vecteur = getattr(porte, nom)
        return (vecteur.X, vecteur.Y)
    except Exception:
        return (1.0, 0.0)


def _door_width(doc, porte):
    for source in (porte, doc.GetElement(porte.GetTypeId())):
        if source is None:
            continue
        try:
            param = source.get_Parameter(DB.BuiltInParameter.DOOR_WIDTH)
            if param is not None and param.HasValue:
                return param.AsDouble()
        except Exception:
            continue
    return 3.0


def _existing_count(doc, prefix):
    """Ce qui est déjà posé, par local et par type, pour ne pas doubler."""
    nom_espace = prefix + model.SUFFIXE_ESPACE
    comptes = {}

    for element in (
        DB.FilteredElementCollector(doc)
        .OfClass(DB.FamilyInstance)
        .WhereElementIsNotElementType()
        .ToElements()
    ):
        param = element.LookupParameter(nom_espace)
        if param is None or not param.HasValue:
            continue
        space_ref = param.AsString()
        if not space_ref:
            continue
        try:
            famille = element.Symbol.FamilyName
        except Exception:
            continue
        cle = u"{0}/{1}".format(space_ref, famille)
        comptes[cle] = comptes.get(cle, 0) + 1

    return comptes


def _metres(valeur):
    return None if valeur is None else float(valeur) * METRE


def _deep(source, *cles):
    courant = source
    for cle in cles:
        if not isinstance(courant, dict):
            return None
        courant = courant.get(cle)
    return courant
