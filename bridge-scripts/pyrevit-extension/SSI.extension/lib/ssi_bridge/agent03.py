# -*- coding: utf-8 -*-
"""Agent 3 — écriture du zonage sur les espaces.

Une zone SSI n'est pas un objet Revit. Ni la zone de détection, ni la zone de
mise en sécurité, ni la zone d'extinction n'ont d'équivalent natif : ce sont
des **découpages logiques**, portés par des paramètres partagés sur les locaux
et lus par les filtres de vue et les nomenclatures.

Le script n'a donc rien à créer. Il écrit, sur chaque espace, les paramètres
que l'Agent 3 a déclarés pour la zone à laquelle il appartient.

── Le cas des appartenances multiples ───────────────────────────────────
Un local peut relever de plusieurs zones du même type — deux ZD dans un grand
plateau, par exemple. Un paramètre ne porte qu'une valeur. Le script écrit la
première et **signale les autres** plutôt que de les concaténer : une valeur
« ZD-001, ZD-002 » casserait silencieusement tout filtre et toute nomenclature
bâtis dessus, sans que rien ne le dise avant la relecture du plan.
"""

from Autodesk.Revit import DB

from ssi_bridge import model


def run(doc, job, specs, report):
    zones = (specs.get("zones.json") or {}).get("zones") or []
    mapping = (specs.get("space_zone_mapping.json") or {}).get("space_zone_mapping") or {}

    if not zones:
        report.failed("zone", "zones.json", u"Aucune zone dans la spécification.")
        return

    espaces = model.spaces_by_ref(doc, job.prefix)
    if not espaces:
        report.failed(
            "zone", "spaces",
            u"Aucun espace ne porte « {0}{1} » dans la maquette. Lancez d'abord la "
            u"création des espaces (Agent 2) : c'est elle qui pose ce repère.".format(
                job.prefix, model.SUFFIXE_ESPACE
            ),
        )
        return

    par_id = {}
    for zone in zones:
        if zone.get("id"):
            par_id[zone["id"]] = zone

    plan = _resolve(mapping, par_id, espaces, report)

    if job.dry_run:
        # report.counts() ne compte les créations que dans la passe d'écriture,
        # qu'un essai à blanc n'atteint jamais : le nombre « renseignés » vient
        # donc du plan résolu, pas du rapport.
        _, sautes, echecs = report.counts()
        report.note(
            u"Essai à blanc : rien n'a été écrit. {0} espace(s) seraient renseignés, "
            u"{1} sautés, {2} en échec.".format(len(plan), sautes, echecs)
        )
        return

    if not plan:
        report.note(u"Aucun zonage à écrire.")
        return

    transaction = DB.Transaction(doc, u"SSI — écriture du zonage")
    transaction.Start()
    try:
        for item in plan:
            refus = model.set_parameters(item["space"], item["values"])
            if refus:
                report.failed("zone_parameters", item["id"], u" ; ".join(refus))
            else:
                report.created(
                    "zoning", item["id"],
                    name=u", ".join(sorted(item["values"].keys())),
                    element_id=item["space"].Id.IntegerValue,
                )
        transaction.Commit()
    except Exception:
        transaction.RollBack()
        raise


def _resolve(mapping, par_id, espaces, report):
    plan = []

    for space_ref, appartenances in mapping.items():
        space = espaces.get(space_ref)
        if space is None:
            report.failed(
                "zoning", space_ref,
                u"Espace introuvable dans la maquette. L'Agent 2 l'a déclaré mais le "
                u"pont ne l'a pas créé, ou il a été supprimé depuis.",
            )
            continue

        valeurs = {}
        for type_zone in sorted(appartenances.keys()):
            identifiants = appartenances.get(type_zone) or []
            if not identifiants:
                continue

            if len(identifiants) > 1:
                report.failed(
                    "zoning", u"{0}/{1}".format(space_ref, type_zone),
                    u"Ce local relève de {0} zones {1} ({2}). Un paramètre ne porte "
                    u"qu'une valeur : les concaténer casserait les filtres de vue et "
                    u"les nomenclatures. À trancher dans l'Agent 3.".format(
                        len(identifiants), type_zone, u", ".join(identifiants)
                    ),
                )

            zone = par_id.get(identifiants[0])
            if zone is None:
                report.failed(
                    "zoning", u"{0}/{1}".format(space_ref, type_zone),
                    u"Zone « {0} » absente de zones.json.".format(identifiants[0]),
                )
                continue

            valeurs.update(zone.get("shared_parameters") or {})

        if not valeurs:
            report.skipped("zoning", space_ref, u"Aucune zone rattachée à ce local.")
            continue

        plan.append({"id": space_ref, "space": space, "values": valeurs})

    return plan
