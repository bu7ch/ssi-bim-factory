# -*- coding: utf-8 -*-
"""Agent 2 — création des espaces MEP.

Un espace MEP se crée en un **point** d'une zone close. Ce point, l'Agent 2 ne
l'a pas : il travaille sur une liste de locaux, pas sur une géométrie. Le
script le prend donc au local d'architecte de même numéro — c'est lui qui
porte la géométrie, et c'est la seule source légitime.

Conséquence assumée : un local déclaré par l'Agent 2 sans local d'architecte
correspondant **n'est pas créé**, et le rapport le dit. Créer l'espace ailleurs
« pour ne pas bloquer » donnerait un local SSI qui ne recouvre rien, et toute
la chaîne aval — zonage, implantation, quantitatifs — s'appuierait dessus.

Le script écrit aussi ``{préfixe}Space_Ref`` : c'est ce repère, et lui seul,
qui permettra aux Agents 3 et 5 de retrouver le local. Voir ``model.py``.

── ``export_rooms``, l'entrée symétrique de l'Agent 6 ───────────────────
L'Agent 2 ne voit jamais Revit : sans qu'on lui donne la liste des locaux
d'architecte quelque part en texte, il ne peut que dire qu'il n'en a aucun,
même si la maquette architecturale est liée et à jour. ``export_rooms``
inventorie les locaux — maquette hôte et maquettes liées — et alimente le
prompt de l'Agent 2, exactement comme ``export_cable_paths`` le fait pour
l'Agent 6. Lecture seule, aucune transaction.
"""

from Autodesk.Revit import DB

from ssi_bridge import model, revit
from ssi_bridge.revit import ResolveError

#: Un pied carré en mètres carrés, et un pied cube en mètres cubes.
METRE_CARRE = 0.3048 ** 2
METRE_CUBE = 0.3048 ** 3


def run(doc, job, specs, report):
    spaces = (specs.get("spaces.json") or {}).get("spaces") or []
    exclus = (specs.get("spaces.json") or {}).get("excluded_rooms") or []

    if not spaces:
        report.failed("space", "spaces.json", u"Aucun local dans la spécification.")
        return

    nom_repere = job.prefix + model.SUFFIXE_ESPACE

    plan = _resolve(doc, spaces, job, report)
    _report_excluded(exclus, report)

    if job.dry_run:
        # report.counts() ne compte les créations que dans la passe d'écriture,
        # qu'un essai à blanc n'atteint jamais : le nombre « créés » vient donc
        # du plan résolu, pas du rapport.
        _, sautes, echecs = report.counts()
        report.note(
            u"Essai à blanc : rien n'a été écrit. {0} espace(s) seraient créés, "
            u"{1} sont déjà présents, {2} ne peuvent pas l'être.".format(
                len(plan), sautes, echecs)
        )
        return

    if not plan:
        report.note(u"Aucun espace à créer.")
        return

    transaction = DB.Transaction(doc, u"SSI — création des espaces")
    transaction.Start()
    try:
        for item in plan:
            _create(doc, item, nom_repere, report)
        transaction.Commit()
    except Exception:
        transaction.RollBack()
        raise


def _resolve(doc, spaces, job, report):
    locaux = model.rooms_by_number(doc)
    existants = model.spaces_by_number(doc)
    plan = []

    if not locaux:
        report.failed(
            "space", "rooms",
            u"Aucun local d'architecte dans la maquette. Les espaces MEP se posent "
            u"dans les locaux existants : liez d'abord la maquette architecturale.",
        )
        return plan

    for entree in spaces:
        ident = entree.get("id") or u"?"
        numero = entree.get("room_number")

        if not numero:
            report.failed("space", ident, u"Local sans numéro dans la spécification.")
            continue

        cle = revit.normalize(numero)

        if cle in existants:
            report.skipped("space", ident, u"Espace déjà présent.", name=entree.get("room_name"))
            continue

        trouve = locaux.get(cle)
        if trouve is None:
            report.failed(
                "space", ident,
                u"Aucun local d'architecte numéroté « {0} ». Le script ne place pas "
                u"un espace au jugé : le local SSI ne recouvrirait rien, et tout "
                u"l'aval s'appuierait dessus.".format(numero),
                name=entree.get("room_name"),
            )
            continue

        try:
            niveau = revit.find_level(doc, entree.get("level"))
        except ResolveError as error:
            report.failed("space", ident, u"{0}".format(error), name=entree.get("room_name"))
            continue

        local, transform = trouve
        point = _room_point(local, transform)
        if point is None:
            report.failed(
                "space", ident,
                u"Le local « {0} » n'a pas de point d'implantation exploitable.".format(numero),
                name=entree.get("room_name"),
            )
            continue

        plan.append({
            "id": ident,
            "number": numero,
            "name": entree.get("room_name"),
            "level": niveau,
            "point": point,
            "shared": entree.get("shared_parameters") or {},
        })

    return plan


def _create(doc, item, nom_repere, report):
    try:
        space = doc.Create.NewSpace(item["level"], DB.UV(item["point"][0], item["point"][1]))
    except Exception as error:
        report.failed("space", item["id"], u"Création refusée : {0}".format(error),
                      name=item["name"])
        return

    if space is None:
        report.failed(
            "space", item["id"],
            u"Revit n'a pas créé d'espace à ce point : la zone n'est probablement pas "
            u"close pour la phase active.",
            name=item["name"],
        )
        return

    try:
        space.Number = item["number"]
        if item["name"]:
            space.Name = item["name"]
    except Exception as error:
        report.failed("space", item["id"], u"Numérotation refusée : {0}".format(error))
        return

    # Le repère d'abord : c'est lui qui rend le local retrouvable. Les
    # paramètres déclarés par l'agent ensuite.
    valeurs = {nom_repere: item["id"]}
    valeurs.update(item["shared"])

    refus = model.set_parameters(space, valeurs)
    if refus:
        report.failed(
            "space_parameters", item["id"],
            u"Espace créé, mais {0}. Sans « {1} », les Agents 3 et 5 ne le "
            u"retrouveront pas.".format(u" ; ".join(refus), nom_repere),
            name=item["name"],
        )
        return

    report.created("space", item["id"], name=item["name"], element_id=space.Id.IntegerValue)


def _room_point(local, transform):
    """Point d'implantation du local, ramené dans les coordonnées de la
    maquette hôte — le local vit presque toujours dans un fichier lié."""
    try:
        emplacement = local.Location
        if isinstance(emplacement, DB.LocationPoint):
            point = transform.OfPoint(emplacement.Point)
            return (point.X, point.Y)
    except Exception:
        pass
    return None


def _report_excluded(exclus, report):
    """Les locaux écartés par l'agent le sont explicitement, pas par oubli."""
    for entree in exclus:
        report.skipped(
            "space", entree.get("room_number") or u"?",
            u"Écarté par l'Agent 2 : {0}".format(entree.get("reason") or u"motif non précisé"),
            name=entree.get("room_name"),
        )


# ─────────────────────────────────────────────────────────────────────────
#  Export amont — lecture seule
# ─────────────────────────────────────────────────────────────────────────

def export_rooms(doc, job, report):
    """Inventorie les locaux d'architecte — hôte et maquettes liées.

    N'ouvre aucune transaction : c'est un relevé, pas une écriture. Un numéro
    de local porté par plusieurs documents (la référence dans le lien, et une
    éventuelle copie dans l'hôte) n'est rendu qu'une fois, au même titre que
    ``model.rooms_by_number`` ne garde que la première rencontrée.
    """
    entrees = []
    vus = set()
    documents = [(doc, DB.Transform.Identity)] + revit.linked_documents(doc)

    for document, transform in documents:
        for room in (
            DB.FilteredElementCollector(document)
            .OfCategory(DB.BuiltInCategory.OST_Rooms)
            .WhereElementIsNotElementType()
            .ToElements()
        ):
            try:
                numero = room.Number
                aire = room.Area
            except Exception:
                continue
            if not numero or aire <= 0 or numero in vus:
                continue
            vus.add(numero)
            entrees.append(_describe_room(document, room, transform))

    if not entrees:
        report.failed(
            "room", "inventory",
            u"Aucun local d'architecte dans la maquette hôte ni dans les maquettes "
            u"liées. L'Agent 2 ne peut pas proposer d'espaces sans cet inventaire : "
            u"liez la maquette architecturale avant de relancer.",
        )
        return None

    report.note(u"{0} local(aux) relevé(s), toutes maquettes confondues.".format(len(entrees)))

    return {
        "exported_at": None,
        "document": revit.document_info(doc),
        "total_rooms": len(entrees),
        "rooms": entrees,
    }


def _describe_room(document, room, transform):
    point = None
    try:
        emplacement = room.Location
        if isinstance(emplacement, DB.LocationPoint):
            transforme = transform.OfPoint(emplacement.Point)
            point = (round(transforme.X, 3), round(transforme.Y, 3))
    except Exception:
        pass

    return {
        "number": room.Number,
        "name": _room_name(room),
        "level": _level_name(room),
        "area_m2": round(room.Area * METRE_CARRE, 2),
        "unbounded_height_m": _unbounded_height_m(room),
        "department": _string_parameter(room, DB.BuiltInParameter.ROOM_DEPARTMENT),
        "point": point,
        "source_document": document.Title,
    }


def _room_name(room):
    try:
        return room.Name
    except Exception:
        return _string_parameter(room, DB.BuiltInParameter.ROOM_NAME)


def _level_name(room):
    try:
        return room.Level.Name if room.Level else None
    except Exception:
        return None


def _unbounded_height_m(room):
    try:
        param = room.get_Parameter(DB.BuiltInParameter.ROOM_HEIGHT)
        if param is not None and param.HasValue:
            return round(param.AsDouble() * 0.3048, 2)
    except Exception:
        pass
    return None


def _string_parameter(element, builtin):
    try:
        param = element.get_Parameter(builtin)
        if param is None or not param.HasValue:
            return None
        return param.AsString() or param.AsValueString()
    except Exception:
        return None
