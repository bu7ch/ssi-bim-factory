# -*- coding: utf-8 -*-
"""Agent 8 — renseignement des livrables.

Deux volets, et ils ne posent pas les mêmes difficultés.

**Les cartouches** se heurtent au fait qu'un cartouche est propre au bureau
d'études : Revit n'a que quatre champs natifs (dessinateur, date de diffusion,
vérificateur, approbateur), le reste vit dans des paramètres partagés dont
personne n'impose le nom. Le script écrit donc ce qui a un équivalent natif, et
cherche les autres **par suffixe** — `_Etat`, `_Indice`, `_Modifications`,
`_Phase`. Un champ sans destination est *sauté avec son motif*, pas écrit dans
un champ voisin : une révision rangée dans un commentaire ne se voit pas, et
part au client.

**Les nomenclatures** se heurtent à un filtre exprimé en prose —
« DEMO_Adresse renseignée ». Le tri et le groupement, eux, sont exécutables et
le sont. Le filtre est refusé, en nommant ce qui manque.

── Ce que le script ne fait pas ─────────────────────────────────────────
Il ne crée aucune feuille ni aucune nomenclature : elles viennent de l'Agent 1.
Une feuille absente est un échec qui renvoie à l'Agent 1, pas une feuille créée
au passage — sinon deux agents créeraient le même objet, et le numéro de
feuille dépendrait de l'ordre des clics.
"""

from Autodesk.Revit import DB

from ssi_bridge import model, revit


#: Champs de cartouche qui ont un équivalent natif dans Revit.
NATIFS = {
    "revision_date": DB.BuiltInParameter.SHEET_ISSUE_DATE,
    "designers": DB.BuiltInParameter.SHEET_DRAWN_BY,
}

#: Champs de cartouche cherchés par suffixe parmi les paramètres partagés.
PAR_SUFFIXE = {
    "state": "_Etat",
    "revision": "_Indice",
    "modifications": "_Modifications",
    "phase": "_Phase",
}


def run(doc, job, specs, report):
    feuilles = (specs.get("sheets_populated.json") or {}).get("sheets_populated") or []
    nomenclatures = (specs.get("schedules_populated.json") or {}).get(
        "schedules_populated") or []

    plan_feuilles = _resolve_sheets(doc, feuilles, report)
    plan_nomenclatures = _resolve_schedules(doc, nomenclatures, report)

    if job.dry_run:
        # report.counts() ne compte les créations que dans la passe d'écriture,
        # qu'un essai à blanc n'atteint jamais : le nombre « renseignés » vient
        # donc des plans résolus, pas du rapport.
        _, sautes, echecs = report.counts()
        report.note(
            u"Essai à blanc : rien n'a été écrit. {0} élément(s) seraient renseignés, "
            u"{1} sautés, {2} en échec.".format(
                len(plan_feuilles) + len(plan_nomenclatures), sautes, echecs)
        )
        return

    if not plan_feuilles and not plan_nomenclatures:
        report.note(u"Aucun livrable à renseigner.")
        return

    transaction = DB.Transaction(doc, u"SSI — renseignement des livrables")
    transaction.Start()
    try:
        for item in plan_feuilles:
            _fill_sheet(item, report)
        for item in plan_nomenclatures:
            _fill_schedule(doc, item, report)
        transaction.Commit()
    except Exception:
        transaction.RollBack()
        raise


# ─────────────────────────────────────────────────────────────────────────
#  Feuilles
# ─────────────────────────────────────────────────────────────────────────

def _resolve_sheets(doc, feuilles, report):
    """Retrouve les feuilles créées par l'Agent 1.

    Le rapprochement se fait par **titre** et non par numéro : tant que la
    codification du BIM Manager n'est pas arrêtée, l'Agent 1 numérote toutes
    les feuilles à l'identique (`XXXXX`), et un numéro non discriminant ne
    peut pas servir de clé.
    """
    index = {}
    doublons = set()

    for feuille in (
        DB.FilteredElementCollector(doc).OfClass(DB.ViewSheet).ToElements()
    ):
        cle = revit.normalize(feuille.Name)
        if cle in index:
            doublons.add(cle)
        index[cle] = feuille

    plan = []

    for entree in feuilles:
        ident = entree.get("sheet_id") or u"?"
        cartouche = entree.get("cartouche") or {}
        titre = cartouche.get("title")

        if not titre:
            report.failed("sheet", ident, u"Cartouche sans titre : la feuille est introuvable.")
            continue

        cle = revit.normalize(titre)

        if cle in doublons:
            report.failed(
                "sheet", ident,
                u"Plusieurs feuilles portent le titre « {0} ». Le rapprochement se fait "
                u"par titre tant que la codification n'est pas arrêtée.".format(titre),
            )
            continue

        feuille = index.get(cle)
        if feuille is None:
            report.failed(
                "sheet", ident,
                u"Feuille « {0} » absente de la maquette. Elle est créée par l'Agent 1 ; "
                u"le script ne la crée pas au passage.".format(titre),
            )
            continue

        plan.append({"id": ident, "sheet": feuille, "cartouche": cartouche})

    return plan


def _fill_sheet(item, report):
    feuille = item["sheet"]
    ecrits = []
    sautes = []

    for champ, builtin in NATIFS.items():
        valeur = item["cartouche"].get(champ)
        if valeur is None:
            continue
        try:
            param = feuille.get_Parameter(builtin)
            if param is None or param.IsReadOnly:
                sautes.append(champ)
                continue
            param.Set(u"{0}".format(valeur))
            ecrits.append(champ)
        except Exception:
            sautes.append(champ)

    for champ, suffixe in PAR_SUFFIXE.items():
        valeur = item["cartouche"].get(champ)
        if valeur is None:
            continue
        param = _by_suffix(feuille, suffixe)
        if param is None:
            sautes.append(champ)
            continue
        try:
            param.Set(u"{0}".format(valeur))
            ecrits.append(champ)
        except Exception:
            sautes.append(champ)

    if sautes:
        report.skipped(
            "sheet", item["id"],
            u"{0} champ(s) sans destination dans le cartouche : {1}. Un cartouche est "
            u"propre au bureau d'études ; le script ne range pas une révision dans un "
            u"champ voisin.".format(len(sautes), u", ".join(sorted(sautes))),
            name=item["cartouche"].get("title"),
        )

    if ecrits:
        report.created("sheet", item["id"], name=item["cartouche"].get("title"),
                       element_id=item["sheet"].Id.IntegerValue)


def _by_suffix(element, suffixe):
    """Le préfixe des paramètres partagés appartient au projet, pas au script."""
    for param in element.Parameters:
        try:
            nom = param.Definition.Name
        except Exception:
            continue
        if nom and nom.endswith(suffixe) and not param.IsReadOnly:
            return param
    return None


# ─────────────────────────────────────────────────────────────────────────
#  Nomenclatures
# ─────────────────────────────────────────────────────────────────────────

def _resolve_schedules(doc, nomenclatures, report):
    index = revit.schedules_by_name(doc)
    plan = []

    for entree in nomenclatures:
        ident = entree.get("schedule_id") or u"?"
        contenu = entree.get("content_specification") or {}

        # Le nom de la nomenclature n'est pas dans la sortie de l'Agent 8 :
        # c'est l'Agent 1 qui l'a donné, l'Agent 8 ne cite que l'identifiant.
        nomenclature = index.get(revit.normalize(ident))
        if nomenclature is None:
            nomenclature = _by_identifier(index, ident)

        if nomenclature is None:
            report.failed(
                "schedule", ident,
                u"Nomenclature introuvable dans la maquette. Elle est créée par "
                u"l'Agent 1 sous le nom qu'il lui a donné ; la sortie de l'Agent 8 ne "
                u"cite que l'identifiant « {0} ».".format(ident),
            )
            continue

        if contenu.get("filter"):
            report.failed(
                "schedule_filter", ident,
                u"Filtre « {0} » non exécutable : il désigne une condition en clair, pas "
                u"un champ et un opérateur. À structurer dans la sortie de "
                u"l'Agent 8.".format(contenu["filter"]),
            )

        plan.append({"id": ident, "schedule": nomenclature, "content": contenu})

    return plan


def _by_identifier(index, ident):
    """Repli : une nomenclature dont le nom contient l'identifiant."""
    cible = revit.normalize(ident)
    candidats = [vue for cle, vue in index.items() if cible in cle]
    return candidats[0] if len(candidats) == 1 else None


def _fill_schedule(doc, item, report):
    definition = item["schedule"].Definition
    disponibles = _fields_by_name(doc, definition)

    applique = []
    refus = []

    # Tri et groupement se déclarent ensemble dans Revit : un champ de
    # groupement est un champ de tri qui affiche un en-tête.
    groupement = item["content"].get("grouping")
    sous_totaux = item["content"].get("subtotals") is True

    ordre = []
    if groupement:
        ordre.append((groupement, True))
    for champ in item["content"].get("sort_by") or []:
        ordre.append((champ, False))

    try:
        definition.ClearSortGroupFields()
    except Exception:
        pass

    for nom, groupe in ordre:
        champ = disponibles.get(revit.normalize(nom))
        if champ is None:
            refus.append(nom)
            continue
        try:
            regle = DB.ScheduleSortGroupField(champ.FieldId)
            if groupe:
                regle.ShowHeader = True
                regle.ShowFooter = sous_totaux
            definition.AddSortGroupField(regle)
            applique.append(nom)
        except Exception as error:
            refus.append(u"{0} ({1})".format(nom, error))

    if refus:
        report.failed(
            "schedule", item["id"],
            u"Champ(s) de tri ou de groupement absent(s) de la nomenclature : {0}. "
            u"Ils doivent y figurer, donc être déclarés par l'Agent 1.".format(
                u", ".join(refus)),
        )

    if applique:
        report.created("schedule", item["id"], name=u", ".join(applique),
                       element_id=item["schedule"].Id.IntegerValue)


def _fields_by_name(doc, definition):
    index = {}
    for identifiant in definition.GetFieldOrder():
        champ = definition.GetField(identifiant)
        try:
            index[revit.normalize(champ.GetName())] = champ
        except Exception:
            continue
    return index
