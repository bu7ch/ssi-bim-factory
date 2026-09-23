# -*- coding: utf-8 -*-
"""Agent 9 — mise en page et tracé des synoptiques.

L'Agent 9 rend un **graphe** — des nœuds, des arêtes — et des **règles de mise
en page**. Il ne donne aucune coordonnée, et c'est le bon partage : la place
disponible dépend de la vue de dessin, de son échelle et du cartouche, que
l'agent ne voit pas.

Le script applique les règles déclarées : orientation, position de la racine,
regroupement par zone de détection, écartements en millimètres. Les
millimètres sont des millimètres **papier** : ils sont multipliés par l'échelle
de la vue, faute de quoi un synoptique au 1:50 sortirait cinquante fois trop
petit à l'impression.

── Pourquoi le script refuse de redessiner une vue non vide ─────────────
Rejouer le tracé sur une vue déjà dessinée superposerait deux synoptiques, et
la surcharge ne se verrait qu'à l'impression. Vider la vue serait pire : le
projeteur y a peut-être ajouté des annotations à la main, et rien ne
distinguerait les siennes de celles du pont. Le script s'arrête donc, et
demande que la vue soit vidée sciemment.

── Ce qui n'est pas exécutable ──────────────────────────────────────────
Les styles de trait déclarés (`solid`, `dashed`, `dot`) nomment des motifs,
pas des styles de ligne du projet. Le script trace au style courant et le
signale une fois, plutôt que d'inventer une correspondance qui ferait passer
une boucle retour pour une boucle aller sur un plan signé.
"""

from Autodesk.Revit import DB

from ssi_bridge import revit


#: Un millimètre en pieds.
MILLIMETRE = 1.0 / 304.8

#: Écartements de repli, quand les règles de mise en page n'en donnent pas.
DEFAUTS = {"node_horizontal_mm": 40.0, "node_vertical_mm": 30.0, "group_padding_mm": 10.0}


def run(doc, job, specs, report):
    synoptiques = (specs.get("synoptics.json") or {}).get("synoptics") or []
    if not synoptiques:
        report.failed("synoptic", "synoptics.json", u"Aucun synoptique dans la spécification.")
        return

    vues = _drafting_views(doc)
    style_texte = _text_type(doc)
    plan = []

    for entree in synoptiques:
        item = _resolve(doc, entree, vues, style_texte, report)
        if item:
            plan.append(item)

    if job.dry_run:
        # report.counts() ne compte les créations que dans la passe d'écriture,
        # qu'un essai à blanc n'atteint jamais : le nombre « dessinés » vient
        # donc du plan résolu, pas du rapport.
        _, sautes, echecs = report.counts()
        report.note(
            u"Essai à blanc : rien n'a été tracé. {0} synoptique(s) seraient dessinés, "
            u"{1} sautés, {2} en échec.".format(len(plan), sautes, echecs)
        )
        return

    if not plan:
        report.note(u"Aucun synoptique à tracer.")
        return

    transaction = DB.Transaction(doc, u"SSI — tracé des synoptiques")
    transaction.Start()
    try:
        for item in plan:
            _draw(doc, item, report)
        transaction.Commit()
    except Exception:
        transaction.RollBack()
        raise


# ─────────────────────────────────────────────────────────────────────────
#  Passe 1 — résolution et mise en page
# ─────────────────────────────────────────────────────────────────────────

def _resolve(doc, entree, vues, style_texte, report):
    ident = entree.get("synoptic_id") or u"?"
    cible = entree.get("target_drafting_view")

    if not cible:
        report.failed("synoptic", ident, u"Aucune vue de dessin cible déclarée.")
        return None

    vue = vues.get(revit.normalize(cible))
    if vue is None:
        report.failed(
            "synoptic", ident,
            u"Vue de dessin « {0} » absente de la maquette. Elle est créée par "
            u"l'Agent 1.".format(cible),
        )
        return None

    if _has_content(doc, vue):
        report.skipped(
            "synoptic", ident,
            u"La vue « {0} » contient déjà un dessin. Le script ne superpose pas un "
            u"second synoptique et n'efface pas ce que le projeteur a pu y ajouter : "
            u"videz-la avant de régénérer.".format(cible),
        )
        return None

    if style_texte is None:
        report.failed(
            "synoptic", ident,
            u"Aucun type de texte dans la maquette : les étiquettes ne peuvent pas être "
            u"posées.",
        )
        return None

    graphe = entree.get("graph") or {}
    noeuds = graphe.get("nodes") or []
    aretes = graphe.get("edges") or []

    if not noeuds:
        report.failed("synoptic", ident, u"Graphe sans nœud.")
        return None

    positions = _layout(noeuds, entree.get("layout_rules") or {}, vue.Scale)
    symboles = _symbols(doc, noeuds, ident, report)

    return {
        "id": ident,
        "view": vue,
        "nodes": noeuds,
        "edges": aretes,
        "positions": positions,
        "symbols": symboles,
        "text_type": style_texte,
        "labels": (entree.get("layout_rules") or {}).get("labels_visibility") or {},
        "edge_styles": sorted(set(
            arete.get("type") or u"?" for arete in aretes
        )),
    }


def _layout(noeuds, regles, echelle):
    """Position de chaque nœud, en pieds, dans le repère de la vue.

    Le regroupement déclaré est appliqué tel quel : une colonne par valeur du
    critère, dans l'ordre où les valeurs apparaissent. C'est ce qui rend le
    tracé stable — un regroupement trié autrement redistribuerait toutes les
    colonnes au moindre ajout d'équipement.
    """
    ecarts = dict(DEFAUTS)
    ecarts.update({
        cle: float(valeur)
        for cle, valeur in (regles.get("spacing") or {}).items()
        if isinstance(valeur, (int, float))
    })

    pas_x = (ecarts["node_horizontal_mm"] + ecarts["group_padding_mm"]) * MILLIMETRE * echelle
    pas_y = ecarts["node_vertical_mm"] * MILLIMETRE * echelle

    critere = (regles.get("grouping") or u"").replace("by_", "")
    descendant = (regles.get("orientation") or u"top_to_bottom") == "top_to_bottom"

    racines = [n for n in noeuds if (n.get("role") or u"") == "root"]
    autres = [n for n in noeuds if (n.get("role") or u"") != "root"]

    groupes = []
    index_groupes = {}
    for noeud in autres:
        cle = (noeud.get("attributes") or {}).get(critere) or u"—"
        if cle not in index_groupes:
            index_groupes[cle] = len(groupes)
            groupes.append([])
        groupes[index_groupes[cle]].append(noeud)

    positions = {}
    sens = -1.0 if descendant else 1.0

    for colonne, groupe in enumerate(groupes):
        for rang, noeud in enumerate(groupe):
            positions[noeud.get("node_id")] = (
                colonne * pas_x,
                sens * (rang + 1) * pas_y,
            )

    # La racine est centrée au-dessus de l'ensemble, comme le demande
    # `root_position: top_center`.
    milieu = (len(groupes) - 1) * pas_x / 2.0 if groupes else 0.0
    for rang, racine in enumerate(racines):
        positions[racine.get("node_id")] = (milieu + rang * pas_x, 0.0)

    return positions


def _symbols(doc, noeuds, ident, report):
    """Symboles de détail, résolus une fois par identifiant distinct.

    Résoudre nœud par nœud produirait cinquante-deux échecs identiques pour un
    seul symbole manquant, et le rapport deviendrait illisible.
    """
    charges = {}
    for symbole in (
        DB.FilteredElementCollector(doc)
        .OfCategory(DB.BuiltInCategory.OST_DetailComponents)
        .WhereElementIsElementType()
        .ToElements()
    ):
        try:
            charges[revit.normalize(symbole.FamilyName)] = symbole
            charges[revit.normalize(symbole.Name)] = symbole
        except Exception:
            continue

    resolus = {}
    manquants = []

    for identifiant in sorted(set(n.get("symbol_id") for n in noeuds if n.get("symbol_id"))):
        symbole = charges.get(revit.normalize(identifiant))
        if symbole is None:
            manquants.append(identifiant)
        else:
            resolus[identifiant] = symbole

    if manquants:
        report.failed(
            "synoptic_symbols", ident,
            u"Symbole(s) de détail absent(s) de la maquette : {0}. Les nœuds concernés "
            u"seront tracés en texte seul, le synoptique reste lisible mais n'est pas "
            u"conforme à la charte graphique.".format(u", ".join(manquants)),
        )

    return resolus


# ─────────────────────────────────────────────────────────────────────────
#  Passe 2 — tracé
# ─────────────────────────────────────────────────────────────────────────

def _draw(doc, item, report):
    vue = item["view"]
    positions = item["positions"]
    traces = 0

    for arete in item["edges"]:
        depart = positions.get(arete.get("from"))
        arrivee = positions.get(arete.get("to"))
        if depart is None or arrivee is None:
            report.failed(
                "synoptic_edge", arete.get("edge_id") or u"?",
                u"Arête entre des nœuds absents du graphe.",
            )
            continue
        if depart == arrivee:
            continue

        try:
            ligne = DB.Line.CreateBound(
                DB.XYZ(depart[0], depart[1], 0.0),
                DB.XYZ(arrivee[0], arrivee[1], 0.0),
            )
            doc.Create.NewDetailCurve(vue, ligne)
            traces += 1
        except Exception as error:
            report.failed("synoptic_edge", arete.get("edge_id") or u"?",
                          u"Tracé refusé : {0}".format(error))

    poses = 0
    for noeud in item["nodes"]:
        position = positions.get(noeud.get("node_id"))
        if position is None:
            continue
        if _draw_node(doc, item, noeud, position, report):
            poses += 1

    if item["edge_styles"]:
        report.skipped(
            "synoptic_style", item["id"],
            u"Styles de trait non appliqués ({0}) : la spécification nomme des motifs, "
            u"pas des styles de ligne du projet. Tracé au style courant.".format(
                u", ".join(item["edge_styles"])),
        )

    report.created("synoptic", item["id"],
                   name=u"{0} nœud(s), {1} liaison(s)".format(poses, traces),
                   element_id=vue.Id.IntegerValue)


def _draw_node(doc, item, noeud, position, report):
    point = DB.XYZ(position[0], position[1], 0.0)
    symbole = item["symbols"].get(noeud.get("symbol_id"))

    if symbole is not None:
        try:
            if not symbole.IsActive:
                symbole.Activate()
            doc.Create.NewFamilyInstance(point, symbole, item["view"])
        except Exception as error:
            report.failed("synoptic_node", noeud.get("node_id") or u"?",
                          u"Symbole non posé : {0}".format(error))

    texte = _label(noeud, item["labels"])
    if not texte:
        return True

    try:
        DB.TextNote.Create(doc, item["view"].Id, point, texte, item["text_type"].Id)
        return True
    except Exception as error:
        report.failed("synoptic_node", noeud.get("node_id") or u"?",
                      u"Étiquette non posée : {0}".format(error))
        return False


def _label(noeud, visibilite):
    """Étiquette d'un nœud, selon ce que les règles demandent d'afficher."""
    lignes = [noeud.get("label") or noeud.get("node_id") or u""]
    attributs = noeud.get("attributes") or {}

    if visibilite.get("node_address") and attributs.get("address"):
        lignes.append(u"{0}".format(attributs["address"]))
    if visibilite.get("node_space_name") and attributs.get("space_id"):
        lignes.append(u"{0}".format(attributs["space_id"]))

    return u"\n".join(ligne for ligne in lignes if ligne)


# ─────────────────────────────────────────────────────────────────────────
#  Lectures
# ─────────────────────────────────────────────────────────────────────────

def _drafting_views(doc):
    index = {}
    for vue in DB.FilteredElementCollector(doc).OfClass(DB.ViewDrafting).ToElements():
        if not vue.IsTemplate:
            index[revit.normalize(vue.Name)] = vue
    return index


def _has_content(doc, vue):
    for element in DB.FilteredElementCollector(doc, vue.Id).ToElements():
        categorie = element.Category
        if categorie is None:
            continue
        if int(categorie.Id.IntegerValue) in (
            int(DB.BuiltInCategory.OST_Lines),
            int(DB.BuiltInCategory.OST_TextNotes),
            int(DB.BuiltInCategory.OST_DetailComponents),
        ):
            return True
    return False


def _text_type(doc):
    types = list(DB.FilteredElementCollector(doc).OfClass(DB.TextNoteType).ToElements())
    return types[0] if types else None
