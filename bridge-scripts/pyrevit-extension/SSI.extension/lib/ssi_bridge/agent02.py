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
"""

from Autodesk.Revit import DB

from ssi_bridge import model, revit
from ssi_bridge.revit import ResolveError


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
        report.note(
            u"Essai à blanc : rien n'a été écrit. {0} espace(s) seraient créés, "
            u"{1} sont déjà présents, {2} ne peuvent pas l'être.".format(*report.counts())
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

        local = locaux.get(cle)
        if local is None:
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

        point = _room_point(local)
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


def _room_point(local):
    try:
        emplacement = local.Location
        if isinstance(emplacement, DB.LocationPoint):
            return (emplacement.Point.X, emplacement.Point.Y)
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
