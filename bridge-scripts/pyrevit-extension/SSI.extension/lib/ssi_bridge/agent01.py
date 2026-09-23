# -*- coding: utf-8 -*-
"""Agent 1 — préparation de la maquette.

Crée les contenants déclarés par la spécification : filtres, vues, vues de
dessin, feuilles, nomenclatures. Ne place aucun équipement, n'écrit aucun
paramètre métier.

── Deux passes, et l'ordre compte ────────────────────────────────────────
Tout est **résolu** avant que la moindre transaction ne s'ouvre : niveaux,
gabarits, catégories, cartouche, doublons de numérotation. L'essai à blanc
s'arrête à la fin de cette passe et rend le même rapport. Ouvrir une
transaction pour découvrir au sixième élément qu'un niveau n'existe pas
laisserait la maquette à moitié faite, ce qui est le pire des états.

── Ce qui est conservé en cas d'échec partiel ───────────────────────────
Les éléments créés avant un échec sont **conservés**, et l'exécution est
déclarée non conforme. Rejouer après correction ne recrée rien : ce qui
existe est sauté. Tout annuler ferait perdre huit vues justes pour un filtre
faux, et le projeteur relancerait à l'identique.

── Ce que ce script refuse de faire ─────────────────────────────────────
Il ne crée pas de gabarit de vue : un gabarit est un jeu de dérogations
graphiques, la spécification n'en porte que le nom. Il ne devine aucune
catégorie Revit. Il ne construit pas un filtre dont la règle n'est pas
exprimée en termes exécutables. Dans les trois cas il échoue en nommant
précisément ce qui manque à la spécification — c'est une information utile,
pas une gêne à contourner.
"""

import re

from Autodesk.Revit import DB
from System.Collections.Generic import List

from ssi_bridge import revit
from ssi_bridge.revit import ResolveError


def run(doc, job, specs, report):
    """Exécute la préparation. Rend ``None`` ; tout passe par le rapport."""
    vues = specs.get("views.json") or {}
    feuilles = (specs.get("sheets.json") or {}).get("sheets") or []
    nomenclatures = (specs.get("schedules.json") or {}).get("schedules") or []
    arborescence = (specs.get("project_tree.json") or {}).get("project_tree") or []

    _report_project_tree(arborescence, report)

    plan = _resolve(doc, vues, feuilles, nomenclatures, report)

    if job.dry_run:
        # report.counts() ne compte les créations que dans la passe d'écriture,
        # qu'un essai à blanc n'atteint jamais : le nombre « créés » vient donc
        # du plan résolu, pas du rapport.
        resolus = sum(len(plan[cle]) for cle in
                      ("filters", "views", "drafting_views", "sheets", "schedules"))
        _, sautes, echecs = report.counts()
        report.note(
            u"Essai à blanc : rien n'a été écrit. {0} élément(s) seraient créés, "
            u"{1} sont déjà présents, {2} ne peuvent pas l'être.".format(
                resolus, sautes, echecs)
        )
        return

    if not plan["creatable"]:
        report.note(u"Aucun élément à créer : rien n'a été écrit dans la maquette.")
        return

    transaction = DB.Transaction(doc, u"SSI — préparation de la maquette")
    transaction.Start()
    try:
        _create_filters(doc, plan, report)
        _create_views(doc, plan, report)
        _create_drafting_views(doc, plan, report)
        _create_sheets(doc, plan, report)
        _create_schedules(doc, plan, report)
        transaction.Commit()
    except Exception:
        transaction.RollBack()
        raise

    crees, sautes, echecs = report.counts()
    if echecs:
        report.note(
            u"{0} élément(s) créé(s) et conservé(s) malgré {1} échec(s). Corrigez "
            u"la spécification et relancez : ce qui existe sera sauté.".format(crees, echecs)
        )


# ─────────────────────────────────────────────────────────────────────────
#  Passe 1 — résolution, sans écriture
# ─────────────────────────────────────────────────────────────────────────

def _resolve(doc, vues, feuilles, nomenclatures, report):
    plan = {
        "filters": [],
        "views": [],
        "drafting_views": [],
        "sheets": [],
        "schedules": [],
        "creatable": False,
    }

    existants = revit.views_by_name(doc)

    _resolve_filters(doc, vues.get("filters") or [], plan, report)
    _check_templates(doc, vues.get("view_templates") or [], report)
    _resolve_views(doc, vues.get("views") or [], existants, plan, report)
    _resolve_drafting_views(doc, vues.get("drafting_views") or [], existants, plan, report)
    _resolve_sheets(doc, feuilles, plan, report)
    _resolve_schedules(doc, nomenclatures, plan, report)

    plan["creatable"] = any(
        plan[key] for key in ("filters", "views", "drafting_views", "sheets", "schedules")
    )
    return plan


def _resolve_filters(doc, filtres, plan, report):
    existants = {}
    for element in DB.FilteredElementCollector(doc).OfClass(DB.ParameterFilterElement):
        existants[revit.normalize(element.Name)] = element

    for entree in filtres:
        ident = entree.get("id") or u"?"

        if revit.normalize(ident) in existants:
            report.skipped("filter", ident, u"Filtre déjà présent dans la maquette.")
            continue

        categories = _parse_filter_rule(entree.get("rule"))
        if categories is None:
            report.failed(
                "filter", ident,
                u"Règle « {0} » non exécutable : elle désigne un paramètre sans dire "
                u"sur quelles catégories l'appliquer. Un filtre Revit exige au moins "
                u"une catégorie. À préciser dans la spécification de l'Agent 1."
                .format(entree.get("rule")),
            )
            continue

        try:
            resolues = [revit.find_category(doc, nom) for nom in categories]
        except ResolveError as error:
            report.failed("filter", ident, u"{0}".format(error))
            continue

        plan["filters"].append({"id": ident, "categories": resolues})


def _parse_filter_rule(rule):
    """« category=A OR category=B » → ``[A, B]``. Tout le reste → ``None``.

    Un filtre bâti sur une règle mal comprise est pire qu'un filtre absent :
    il masque des équipements sur un plan signé, silencieusement.
    """
    if not rule:
        return None

    morceaux = re.split(r"\s+(?:OR|OU)\s+", u"{0}".format(rule))
    categories = []
    for morceau in morceaux:
        found = re.match(r"^\s*category\s*=\s*(.+?)\s*$", morceau, re.IGNORECASE)
        if not found:
            return None
        categories.append(found.group(1))
    return categories or None


def _check_templates(doc, gabarits, report):
    """Les gabarits ne se créent pas ici — on vérifie seulement qu'ils existent."""
    for entree in gabarits:
        ident = entree.get("id") or u"?"
        try:
            revit.find_template(doc, ident)
            report.skipped("view_template", ident, u"Gabarit déjà présent.")
        except ResolveError:
            report.failed(
                "view_template", ident,
                u"Gabarit absent de la maquette. Un gabarit est un jeu de dérogations "
                u"graphiques ; la spécification n'en porte que le nom (source déclarée : "
                u"{0}). Transférez-le depuis le gabarit du bureau d'études avant de "
                u"relancer.".format(entree.get("graphic_overrides_source") or u"non déclarée"),
            )


def _resolve_views(doc, vues, existants, plan, report):
    try:
        type_plan = revit.find_view_family_type(doc, DB.ViewFamily.FloorPlan)
    except ResolveError as error:
        for entree in vues:
            report.failed("view", entree.get("id") or u"?", u"{0}".format(error))
        return

    for entree in vues:
        ident = entree.get("id") or u"?"
        nom = entree.get("name")

        if not nom:
            report.failed("view", ident, u"Vue sans nom dans la spécification.")
            continue

        if revit.normalize(nom) in existants:
            report.skipped("view", ident, u"Vue déjà présente.", name=nom)
            continue

        try:
            niveau = revit.find_level(doc, entree.get("level"))
        except ResolveError as error:
            report.failed("view", ident, u"{0}".format(error), name=nom)
            continue

        gabarit = None
        if entree.get("view_template"):
            try:
                gabarit = revit.find_template(doc, entree["view_template"])
            except ResolveError as error:
                report.failed("view", ident, u"{0}".format(error), name=nom)
                continue

        plan["views"].append({
            "id": ident,
            "name": nom,
            "level": niveau,
            "type": type_plan,
            "scale": revit.parse_scale(entree.get("scale")),
            "template": gabarit,
            "filters": entree.get("filters") or [],
        })


def _resolve_drafting_views(doc, vues, existants, plan, report):
    if not vues:
        return

    try:
        type_dessin = revit.find_view_family_type(doc, DB.ViewFamily.Drafting)
    except ResolveError as error:
        for entree in vues:
            report.failed("drafting_view", entree.get("id") or u"?", u"{0}".format(error))
        return

    for entree in vues:
        ident = entree.get("id") or u"?"
        nom = entree.get("name")
        if not nom:
            report.failed("drafting_view", ident, u"Vue de dessin sans nom.")
        elif revit.normalize(nom) in existants:
            report.skipped("drafting_view", ident, u"Vue de dessin déjà présente.", name=nom)
        else:
            plan["drafting_views"].append({"id": ident, "name": nom, "type": type_dessin})


def _resolve_sheets(doc, feuilles, plan, report):
    if not feuilles:
        return

    # Un numéro de feuille est unique dans Revit. Huit feuilles numérotées
    # « XXXXX » — ce que produit l'Agent 1 tant que la codification n'est pas
    # tranchée — se refusent l'une l'autre. Le dire ici, une fois, vaut mieux
    # que sept échecs de création qui donneraient à croire à un bug du script.
    vus = {}
    doublons = set()
    for entree in feuilles:
        numero = revit.normalize(entree.get("number"))
        if numero in vus:
            doublons.add(numero)
        vus[numero] = True

    try:
        cartouche = revit.find_titleblock(doc)
    except ResolveError as error:
        for entree in feuilles:
            report.failed("sheet", entree.get("id") or u"?", u"{0}".format(error))
        return

    existantes = revit.sheets_by_number(doc)

    for entree in feuilles:
        ident = entree.get("id") or u"?"
        numero = entree.get("number")
        cle = revit.normalize(numero)

        if cle in doublons:
            report.failed(
                "sheet", ident,
                u"Numéro « {0} » porté par plusieurs feuilles de la spécification. "
                u"Revit impose un numéro unique : la codification doit être arrêtée "
                u"avec le BIM Manager avant exécution.".format(numero),
                name=entree.get("title"),
            )
            continue

        if cle in existantes:
            report.skipped("sheet", ident, u"Feuille déjà présente.", name=entree.get("title"))
            continue

        plan["sheets"].append({
            "id": ident,
            "number": numero,
            "title": entree.get("title") or u"",
            "views": entree.get("views") or [],
            "titleblock": cartouche,
        })


def _resolve_schedules(doc, nomenclatures, plan, report):
    existantes = revit.schedules_by_name(doc)

    for entree in nomenclatures:
        ident = entree.get("id") or u"?"
        nom = entree.get("name")

        if not nom:
            report.failed("schedule", ident, u"Nomenclature sans nom.")
            continue

        if revit.normalize(nom) in existantes:
            report.skipped("schedule", ident, u"Nomenclature déjà présente.", name=nom)
            continue

        try:
            categorie = revit.find_category(doc, entree.get("category"))
        except ResolveError as error:
            report.failed("schedule", ident, u"{0}".format(error), name=nom)
            continue

        plan["schedules"].append({
            "id": ident,
            "name": nom,
            "category": categorie,
            "fields": entree.get("fields") or [],
        })


def _report_project_tree(arborescence, report):
    """L'arborescence du navigateur n'est pas créée par le pont.

    Elle se règle par une organisation du navigateur, pilotée par des
    paramètres de vue que la spécification ne nomme pas. Le dire explicitement
    évite de laisser croire que ce volet a été traité.
    """
    for entree in arborescence:
        report.skipped(
            "project_tree", entree.get("path") or u"?",
            u"Arborescence du navigateur non traitée par le pont : elle dépend de "
            u"l'organisation du navigateur du gabarit, que la spécification ne décrit pas.",
        )


# ─────────────────────────────────────────────────────────────────────────
#  Passe 2 — écriture
# ─────────────────────────────────────────────────────────────────────────

def _create_filters(doc, plan, report):
    for item in plan["filters"]:
        try:
            ids = List[DB.ElementId]([cat.Id for cat in item["categories"]])
            element = DB.ParameterFilterElement.Create(doc, item["id"], ids)
            report.created("filter", item["id"], name=item["id"],
                           element_id=element.Id.IntegerValue)
        except Exception as error:
            report.failed("filter", item["id"], u"Création refusée : {0}".format(error))


def _create_views(doc, plan, report):
    for item in plan["views"]:
        try:
            vue = DB.ViewPlan.Create(doc, item["type"].Id, item["level"].Id)
            vue.Name = item["name"]
            if item["scale"]:
                vue.Scale = item["scale"]
            if item["template"]:
                vue.ViewTemplateId = item["template"].Id

            _apply_filters(doc, vue, item, report)

            report.created("view", item["id"], name=item["name"],
                           element_id=vue.Id.IntegerValue)
        except Exception as error:
            report.failed("view", item["id"], u"Création refusée : {0}".format(error),
                          name=item["name"])


def _apply_filters(doc, vue, item, report):
    for nom in item["filters"]:
        try:
            filtre = revit.find_filter(doc, nom)
        except ResolveError as error:
            report.failed("view_filter", u"{0}/{1}".format(item["id"], nom),
                          u"{0}".format(error))
            continue
        try:
            vue.AddFilter(filtre.Id)
        except Exception as error:
            # Un gabarit qui pilote les filtres interdit de les modifier vue par
            # vue. C'est un conflit de spécification, pas une panne.
            report.failed(
                "view_filter", u"{0}/{1}".format(item["id"], nom),
                u"Filtre non appliqué : {0}. Le gabarit de vue pilote peut-être "
                u"déjà les filtres.".format(error),
            )


def _create_drafting_views(doc, plan, report):
    for item in plan["drafting_views"]:
        try:
            vue = DB.ViewDrafting.Create(doc, item["type"].Id)
            vue.Name = item["name"]
            report.created("drafting_view", item["id"], name=item["name"],
                           element_id=vue.Id.IntegerValue)
        except Exception as error:
            report.failed("drafting_view", item["id"],
                          u"Création refusée : {0}".format(error), name=item["name"])


def _create_sheets(doc, plan, report):
    if not plan["sheets"]:
        return

    # L'index est relu ici : des vues viennent d'être créées dans la même
    # transaction, et une feuille peut avoir à les recevoir.
    vues = revit.views_by_name(doc)
    par_id = {}
    for item in plan["views"] + plan["drafting_views"]:
        par_id[item["id"]] = vues.get(revit.normalize(item["name"]))

    for item in plan["sheets"]:
        try:
            feuille = DB.ViewSheet.Create(doc, item["titleblock"].Id)
            feuille.SheetNumber = item["number"]
            if item["title"]:
                feuille.Name = item["title"]

            for reference in item["views"]:
                _place_viewport(doc, feuille, reference, par_id, item, report)

            report.created("sheet", item["id"], name=item["title"],
                           element_id=feuille.Id.IntegerValue)
        except Exception as error:
            report.failed("sheet", item["id"], u"Création refusée : {0}".format(error),
                          name=item["title"])


def _place_viewport(doc, feuille, reference, par_id, item, report):
    vue = par_id.get(reference)
    if vue is None:
        report.failed(
            "viewport", u"{0}/{1}".format(item["id"], reference),
            u"Vue « {0} » introuvable : la feuille est créée, mais vide.".format(reference),
        )
        return

    if not DB.Viewport.CanAddViewToSheet(doc, feuille.Id, vue.Id):
        report.failed(
            "viewport", u"{0}/{1}".format(item["id"], reference),
            u"Vue « {0} » déjà placée sur une autre feuille.".format(reference),
        )
        return

    try:
        DB.Viewport.Create(doc, feuille.Id, vue.Id, _sheet_center(doc, feuille))
    except Exception as error:
        report.failed("viewport", u"{0}/{1}".format(item["id"], reference),
                      u"Placement refusé : {0}".format(error))


def _sheet_center(doc, feuille):
    """Centre du cartouche.

    C'est bien au script de calculer cette position : les agents disent quoi
    porter, jamais où exactement. Un cadrage fin reste au projeteur.
    """
    cartouches = list(
        DB.FilteredElementCollector(doc, feuille.Id)
        .OfCategory(DB.BuiltInCategory.OST_TitleBlocks)
        .ToElements()
    )
    if cartouches:
        boite = cartouches[0].get_BoundingBox(feuille)
        if boite:
            return DB.XYZ(
                (boite.Min.X + boite.Max.X) / 2.0,
                (boite.Min.Y + boite.Max.Y) / 2.0,
                0.0,
            )
    return DB.XYZ(0, 0, 0)


def _create_schedules(doc, plan, report):
    for item in plan["schedules"]:
        try:
            nomenclature = DB.ViewSchedule.CreateSchedule(doc, item["category"].Id)
            nomenclature.Name = item["name"]
            _add_fields(doc, nomenclature, item, report)
            report.created("schedule", item["id"], name=item["name"],
                           element_id=nomenclature.Id.IntegerValue)
        except Exception as error:
            report.failed("schedule", item["id"], u"Création refusée : {0}".format(error),
                          name=item["name"])


def _add_fields(doc, nomenclature, item, report):
    definition = nomenclature.Definition
    disponibles = {}
    for champ in definition.GetSchedulableFields():
        try:
            disponibles[revit.normalize(champ.GetName(doc))] = champ
        except Exception:
            continue

    for nom in item["fields"]:
        champ = disponibles.get(revit.normalize(nom))
        if champ is None:
            report.failed(
                "schedule_field", u"{0}/{1}".format(item["id"], nom),
                u"Champ « {0} » indisponible pour cette catégorie. S'il s'agit d'un "
                u"paramètre partagé, il doit être chargé au projet avant la "
                u"nomenclature.".format(nom),
            )
            continue
        try:
            definition.AddField(champ)
        except Exception as error:
            report.failed("schedule_field", u"{0}/{1}".format(item["id"], nom),
                          u"Ajout refusé : {0}".format(error))
