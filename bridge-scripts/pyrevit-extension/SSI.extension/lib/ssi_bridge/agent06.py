# -*- coding: utf-8 -*-
"""Agent 6 — chemins de câbles existants, puis écriture du câblage.

Deux opérations, et elles n'encadrent pas l'agent par hasard.

``export_cable_paths`` se lance **avant** l'agent : c'est son entrée. Le prompt
de l'Agent 6 dit qu'il refuse de démarrer sans l'inventaire des chemins de
câbles existants, et il a raison — faire cheminer un câble dans un bâtiment
qu'on ne voit pas, c'est inventer un métré.

``apply_wiring`` se lance **après**, et fait une chose que rien d'autre ne
fait : il pose sur chaque équipement le repère que la chaîne lui donne.

── Pourquoi le repère se pose ici et pas à l'implantation ───────────────
Les repères — ``EQ-SP-00-101-DM-1`` — n'existent nulle part avant l'Agent 6 :
l'Agent 5 raisonne en quantités par local, pas en unités. L'Agent 6 est donc le
premier qui les nomme, et c'est ici qu'ils rejoignent la maquette. Sans cette
étape, l'Agent 7 n'aurait aucun moyen de savoir sur quel détecteur écrire
l'adresse ``L01-012``.

L'appariement se fait par local et par famille, dans l'ordre géométrique — voir
``model.instances_in_space``. Deux détecteurs identiques dans le même local
sont interchangeables à ce stade ; ce qui compte est que l'ordre soit **stable
d'une exécution à l'autre**, sinon les adresses valsent à chaque reprise.
"""

from Autodesk.Revit import DB

from ssi_bridge import model, revit


# Ce qu'on inventorie pour l'Agent 6 : les supports de cheminement existants.
CATEGORIES_CHEMINS = [
    (DB.BuiltInCategory.OST_CableTray, "cable_tray"),
    (DB.BuiltInCategory.OST_Conduit, "conduit"),
    (DB.BuiltInCategory.OST_CableTrayFitting, "cable_tray_fitting"),
    (DB.BuiltInCategory.OST_ConduitFitting, "conduit_fitting"),
]


# ─────────────────────────────────────────────────────────────────────────
#  Export amont — lecture seule
# ─────────────────────────────────────────────────────────────────────────

def export_paths(doc, job, report):
    """Inventorie les cheminements existants. N'ouvre aucune transaction."""
    tronçons = []

    for categorie, genre in CATEGORIES_CHEMINS:
        for element in (
            DB.FilteredElementCollector(doc)
            .OfCategory(categorie)
            .WhereElementIsNotElementType()
            .ToElements()
        ):
            tronçons.append(_describe_path(doc, element, genre, job.prefix))

    if not tronçons:
        report.failed(
            "cable_path", "inventory",
            u"Aucun chemin de câbles ni conduit dans la maquette. L'Agent 6 ne peut pas "
            u"faire cheminer un câble dans un bâtiment qui n'en porte aucun : soit les "
            u"cheminements sont dans une maquette liée non chargée, soit ils restent à "
            u"modéliser.",
        )
        return None

    longueur = sum(entry["length_m"] or 0 for entry in tronçons)
    report.note(
        u"{0} tronçon(s) relevé(s), {1:.0f} m cumulés.".format(len(tronçons), longueur)
    )

    reperes = len([entry for entry in tronçons if entry["mark"]])
    if reperes < len(tronçons):
        report.note(
            u"{0} tronçon(s) sans repère : l'Agent 6 ne pourra désigner que les "
            u"autres dans ses parcours.".format(len(tronçons) - reperes)
        )

    return {
        "exported_at": None,
        "document": revit.document_info(doc),
        "total_paths": len(tronçons),
        "total_length_m": round(longueur, 1),
        "paths": tronçons,
    }


def _describe_path(doc, element, genre, prefix):
    return {
        "element_id": element.Id.IntegerValue,
        "kind": genre,
        # Le repère du tronçon est son identité pour l'agent : « CDC-DT01-01 ».
        # On lit le champ Repère, seul champ que les BE renseignent partout.
        "mark": _parameter(element, DB.BuiltInParameter.ALL_MODEL_MARK),
        "type": _type_name(doc, element),
        "level": _level_name(doc, element),
        "size": _parameter(element, DB.BuiltInParameter.RBS_CALCULATED_SIZE),
        "length_m": _length_m(element),
        "shared_parameters": revit.shared_parameters(element, prefix),
    }


def _parameter(element, builtin):
    try:
        param = element.get_Parameter(builtin)
        if param is None or not param.HasValue:
            return None
        return param.AsString() or param.AsValueString()
    except Exception:
        return None


def _length_m(element):
    try:
        param = element.get_Parameter(DB.BuiltInParameter.CURVE_ELEM_LENGTH)
        if param is not None and param.HasValue:
            return round(param.AsDouble() * 0.3048, 2)
    except Exception:
        pass
    return None


def _type_name(doc, element):
    try:
        type_element = doc.GetElement(element.GetTypeId())
        return type_element.Name if type_element else None
    except Exception:
        return None


def _level_name(doc, element):
    try:
        niveau = doc.GetElement(element.LevelId)
        return niveau.Name if niveau else None
    except Exception:
        return None


# ─────────────────────────────────────────────────────────────────────────
#  Écriture du câblage — pose des repères
# ─────────────────────────────────────────────────────────────────────────

def apply_wiring(doc, job, specs, report):
    reseaux = (specs.get("networks.json") or {}).get("networks") or []
    familles = (specs.get("family_mapping.json") or {}).get("family_mapping") or {}
    if not reseaux:
        report.failed("wiring", "networks.json", u"Aucun réseau dans la spécification.")
        return

    nom_repere = job.prefix + model.SUFFIXE_REPERE

    if not model.require_parameter(doc, DB.BuiltInCategory.OST_FireAlarmDevices, nom_repere):
        report.note(
            u"Attention : aucun appareil de sécurité ne porte « {0} ». Si le paramètre "
            u"n'est pas chargé au projet, la pose des repères échouera équipement par "
            u"équipement.".format(nom_repere)
        )

    plan = _resolve_wiring(doc, reseaux, familles, job, report)

    if job.dry_run:
        # report.counts() ne compte les créations que dans la passe d'écriture,
        # qu'un essai à blanc n'atteint jamais : le nombre « posés » vient donc
        # du plan résolu, pas du rapport.
        _, sautes, echecs = report.counts()
        report.note(
            u"Essai à blanc : rien n'a été écrit. {0} repère(s) seraient posés, "
            u"{1} sautés, {2} en échec.".format(len(plan), sautes, echecs)
        )
        return

    if not plan:
        report.note(u"Aucun repère à poser.")
        return

    transaction = DB.Transaction(doc, u"SSI — écriture du câblage")
    transaction.Start()
    try:
        for item in plan:
            refus = model.set_parameters(item["instance"], {nom_repere: item["ref"]})
            if refus:
                report.failed("wiring", item["ref"], u" ; ".join(refus))
            else:
                report.created("wiring", item["ref"], name=item["loop"],
                               element_id=item["instance"].Id.IntegerValue)
        transaction.Commit()
    except Exception:
        transaction.RollBack()
        raise


def _resolve_wiring(doc, reseaux, familles, job, report):
    """Apparie chaque point de boucle à une instance posée dans la maquette.

    L'appariement consomme les instances au fur et à mesure : deux points du
    même type dans le même local ne peuvent pas viser le même équipement.
    """
    deja = model.instances_by_ref(doc, job.prefix)
    disponibles = {}
    plan = []

    for reseau in reseaux:
        for boucle in reseau.get("loops") or []:
            loop_id = boucle.get("loop_id") or u"?"

            for point in boucle.get("points_sequence") or []:
                ref = point.get("equipment_ref")
                space_ref = point.get("space_id")

                if not ref or not space_ref:
                    report.failed("wiring", ref or u"?",
                                  u"Point de boucle sans repère ou sans local.")
                    continue

                if ref in deja:
                    report.skipped("wiring", ref, u"Repère déjà posé sur un équipement.")
                    continue

                # La spécification de l'Agent 6 ne porte que le type
                # d'équipement ; la famille Revit correspondante vient de la
                # table de l'Agent 5. Sans elle, un point de déclencheur manuel
                # pourrait se poser sur un détecteur du même local.
                type_equipement = point.get("equipment_type")
                famille = familles.get(type_equipement)

                if famille is None:
                    report.failed(
                        "wiring", ref,
                        u"Type « {0} » absent de family_mapping.json : impossible de "
                        u"savoir quelle famille viser dans le local {1}.".format(
                            type_equipement or u"?", space_ref),
                    )
                    continue

                cle = u"{0}/{1}".format(space_ref, famille)

                if cle not in disponibles:
                    restantes = model.instances_in_space(doc, job.prefix, space_ref, famille)
                    disponibles[cle] = [
                        instance for instance in restantes
                        if not _already_marked(instance, job.prefix)
                    ]

                if not disponibles[cle]:
                    report.failed(
                        "wiring", ref,
                        u"Aucun équipement libre de la famille « {0} » dans le local "
                        u"{1}. L'implantation (Agent 5) a-t-elle bien tourné ?".format(
                            famille, space_ref),
                    )
                    continue

                plan.append({
                    "ref": ref,
                    "loop": loop_id,
                    "instance": disponibles[cle].pop(0),
                })

    return plan


def _already_marked(instance, prefix):
    param = instance.LookupParameter(prefix + model.SUFFIXE_REPERE)
    if param is None or not param.HasValue:
        return False
    return bool(param.AsString())
