# -*- coding: utf-8 -*-
"""Agent 10 — publication des données électriques dans la maquette.

── Ce que cette opération apporte vraiment ──────────────────────────────
Le bilan de puissance vit dans un JSON, calculé par ``calculator.ts``. Il est
juste, tracé, vérifiable — mais la maquette n'en sait rien. Porter les
consommations unitaires sur les **types de famille** change ça : une
nomenclature Revit peut alors recomposer le bilan à partir des équipements
réellement posés. Le jour où quelqu'un ajoute deux détecteurs dans la maquette
sans repasser par la chaîne, l'écart se voit dans Revit.

C'est le seul endroit du pont où l'écriture vise un **type** et non une
instance : une consommation unitaire est une caractéristique du matériel, pas
de l'exemplaire posé. La cible est donnée par le champ ``revit_type`` de chaque
ligne d'inventaire — elle n'est pas devinée.

Le résultat du dimensionnement AES, lui, est une donnée de portée projet : il
va sur les informations du projet, pas sur un équipement.

── Le piège des unités, et pourquoi le script s'y arrête ────────────────
Écrire 0,35 dans un paramètre typé « intensité » ne pose pas 0,35 mA mais 0,35
**ampère** : Revit interprète les nombres réels en unités internes. Le bilan
sortirait mille fois trop grand, et rien ne le signalerait — les chiffres
resteraient cohérents entre eux. Le script vérifie donc que les paramètres
visés sont des **nombres sans unité**, et refuse d'écrire sinon.

── Ce qui ne passe pas ──────────────────────────────────────────────────
L'AES retenue n'est pas posée : ``aes_model_recommended`` nomme un modèle, pas
un emplacement, et aucun local d'accueil n'est désigné. Les exports ASPIRE et
les notes techniques ne sont pas des objets Revit. Les trois sont signalés
plutôt que passés sous silence.
"""

from Autodesk.Revit import DB

from ssi_bridge import model, revit


def run(doc, job, specs, report):
    bilan = specs.get("power_balance_smsi.json") or {}
    aes = specs.get("aes_dimensioning.json") or {}

    inventaire = bilan.get("equipment_inventory") or []
    if not inventaire:
        report.failed("power", "power_balance_smsi.json",
                      u"Aucun inventaire dans le bilan de puissance.")
        return

    types = model.symbols_by_type_name(doc)
    plan = _resolve_types(inventaire, types, job.prefix, report)
    projet = _resolve_project(doc, bilan, aes, job.prefix, report)

    if job.dry_run:
        # report.counts() ne compte les créations que dans la passe d'écriture,
        # qu'un essai à blanc n'atteint jamais : le nombre « renseignés » vient
        # donc des plans résolus, pas du rapport.
        _, sautes, echecs = report.counts()
        report.note(
            u"Essai à blanc : rien n'a été écrit. {0} élément(s) seraient renseignés, "
            u"{1} sautés, {2} en échec.".format(
                len(plan) + (1 if projet else 0), sautes, echecs)
        )
        return

    if not plan and not projet:
        report.note(u"Aucune donnée électrique à publier.")
        return

    transaction = DB.Transaction(doc, u"SSI — publication des données électriques")
    transaction.Start()
    try:
        for item in plan:
            refus = model.set_parameters(item["symbol"], item["values"])
            if refus:
                report.failed(
                    "power", item["id"],
                    u"{0}. Ces paramètres sont une convention du pont : ils doivent être "
                    u"chargés au projet, en type.".format(u" ; ".join(refus)),
                )
            else:
                report.created("power", item["id"], name=item["label"],
                               element_id=item["symbol"].Id.IntegerValue)

        if projet:
            refus = model.set_parameters(projet["element"], projet["values"])
            if refus:
                report.failed("power_project", "aes", u" ; ".join(refus))
            else:
                report.created("power_project", "aes", name=projet["label"],
                               element_id=projet["element"].Id.IntegerValue)

        transaction.Commit()
    except Exception:
        transaction.RollBack()
        raise


# ─────────────────────────────────────────────────────────────────────────
#  Consommations, sur les types de famille
# ─────────────────────────────────────────────────────────────────────────

def _resolve_types(inventaire, types, prefix, report):
    plan = []

    for ligne in inventaire:
        type_revit = ligne.get("revit_type")
        ident = type_revit or ligne.get("equipment_type") or u"?"

        if not type_revit:
            report.failed(
                "power", ident,
                u"Ligne d'inventaire sans « revit_type » : le script ne devine pas quel "
                u"type de famille porte cette consommation.",
            )
            continue

        symbole = types.get(revit.normalize(type_revit))
        if symbole is None:
            report.failed(
                "power", ident,
                u"Type de famille « {0} » absent de la maquette. Le pont ne charge aucune "
                u"famille.".format(type_revit),
            )
            continue

        veille = ligne.get("standby_current_ma_unit")
        alarme = ligne.get("alarm_current_ma_unit")

        # Un équipement passif figure à l'inventaire pour la cohérence
        # quantitative avec l'Agent 5 ; il n'a rien d'électrique à porter.
        if not veille and not alarme:
            report.skipped(
                "power", ident,
                u"Équipement passif, aucune consommation propre : {0}".format(
                    ligne.get("note") or u"déclaré à 0 mA"),
            )
            continue

        valeurs = {
            prefix + model.SUFFIXES_PUISSANCE["standby"]: veille,
            prefix + model.SUFFIXES_PUISSANCE["alarm"]: alarme,
            prefix + model.SUFFIXES_PUISSANCE["reference"]: ligne.get("constructor_reference"),
        }
        valeurs = {nom: valeur for nom, valeur in valeurs.items() if valeur is not None}

        refus_unite = _unit_guard(symbole, valeurs, report, ident)
        if refus_unite:
            continue

        plan.append({
            "id": ident,
            "symbol": symbole,
            "values": valeurs,
            "label": ligne.get("constructor_reference"),
        })

    return plan


def _unit_guard(element, valeurs, report, ident):
    """Refuse d'écrire des milliampères dans un paramètre typé « intensité ».

    Rend ``True`` quand l'écriture doit être abandonnée.
    """
    for nom, valeur in valeurs.items():
        if not isinstance(valeur, (int, float)):
            continue

        param = element.LookupParameter(nom)
        if param is None:
            continue

        sans_unite = model.is_unitless(param)
        if sans_unite is False:
            report.failed(
                "power", ident,
                u"« {0} » n'est pas un nombre sans unité. Y écrire {1} poserait {1} ampère "
                u"au lieu de {1} milliampère, sans que rien ne le signale : le bilan "
                u"resterait cohérent avec lui-même, en étant mille fois trop grand. "
                u"Déclarez ce paramètre en « Nombre ».".format(nom, valeur),
            )
            return True
        if sans_unite is None:
            report.note(
                u"{0} : type d'unité de « {1} » indéterminable sur cette version de "
                u"l'API. Vérifiez que le paramètre est bien déclaré en « Nombre ».".format(
                    ident, nom)
            )

    return False


# ─────────────────────────────────────────────────────────────────────────
#  Dimensionnement AES, sur les informations projet
# ─────────────────────────────────────────────────────────────────────────

def _resolve_project(doc, bilan, aes, prefix, report):
    calcul = aes.get("computation") or {}
    totaux = bilan.get("totals") or {}

    valeurs = {
        prefix + model.SUFFIXES_AES["model"]: calcul.get("aes_model_recommended"),
        prefix + model.SUFFIXES_AES["capacity"]: calcul.get("battery_capacity_ah_selected"),
        prefix + model.SUFFIXES_AES["standby_total"]: totaux.get("total_standby_ma_with_safety"),
        prefix + model.SUFFIXES_AES["alarm_total"]: totaux.get("total_alarm_ma_with_safety"),
    }
    valeurs = {nom: valeur for nom, valeur in valeurs.items() if valeur is not None}

    if not valeurs:
        report.skipped("power_project", "aes",
                       u"Aucun résultat de dimensionnement à publier.")
        return None

    # L'AES est un équipement réel, mais rien ne dit où la poser.
    if calcul.get("aes_model_recommended"):
        report.skipped(
            "power_equipment", calcul["aes_model_recommended"],
            u"L'AES retenue n'est pas posée dans la maquette : la note de dimensionnement "
            u"nomme un modèle, pas un emplacement. Aucun local d'accueil n'est désigné.",
        )

    _report_side_outputs(report)

    element = model.project_info(doc)
    if element is None:
        report.failed("power_project", "aes",
                      u"Informations du projet inaccessibles dans ce document.")
        return None

    if _unit_guard(element, valeurs, report, u"informations projet"):
        return None

    return {
        "element": element,
        "values": valeurs,
        "label": calcul.get("aes_model_recommended"),
    }


def _report_side_outputs(report):
    """Ce que l'Agent 10 produit et qui ne concerne pas la maquette."""
    report.skipped(
        "power_exports", "aspire",
        u"Les exports ASPIRE sont destinés au logiciel de calcul d'aspiration : ils ne "
        u"correspondent à aucun objet Revit.",
    )
    report.skipped(
        "power_notes", "technical_notes",
        u"Les notes techniques sont des livrables écrits, à joindre au dossier ; elles ne "
        u"s'inscrivent pas dans la maquette.",
    )
