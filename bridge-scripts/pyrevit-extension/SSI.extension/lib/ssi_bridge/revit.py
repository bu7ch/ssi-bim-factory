# -*- coding: utf-8 -*-
"""Résolution des noms de la spécification vers les éléments de la maquette.

Tout ce module obéit à une seule règle : **résoudre, ou échouer en nommant ce
qui manque**. Aucune fonction d'ici ne rend un « à peu près ».

Le cas du niveau l'illustre. La spécification dit ``"level": "00"`` ; la
maquette dit ``Niveau 00``, ``R+0`` ou ``00 - Rez-de-chaussée`` selon le
gabarit du projet. On accepte donc la correspondance partielle — mais
seulement si elle est **unique**. Deux candidats, et c'est une erreur qui
nomme les deux : le script ne choisit pas à la place du projeteur.
"""

import re
import unicodedata

from Autodesk.Revit import DB


# ─────────────────────────────────────────────────────────────────────────
#  Erreur de résolution
# ─────────────────────────────────────────────────────────────────────────

class ResolveError(Exception):
    """Ce que la spécification demande n'existe pas, ou pas d'une seule façon."""


# ─────────────────────────────────────────────────────────────────────────
#  Normalisation
# ─────────────────────────────────────────────────────────────────────────

def normalize(text):
    """Minuscules, sans accents, espaces resserrés.

    Les noms viennent d'un côté d'un prompt rédigé en français, de l'autre
    d'une maquette dont l'interface est localisée. Comparer « Détecteurs » à
    « detecteurs » ne devrait pas être un échec.
    """
    if text is None:
        return ""
    value = unicodedata.normalize("NFKD", u"{0}".format(text))
    value = u"".join(char for char in value if not unicodedata.combining(char))
    return re.sub(r"\s+", " ", value).strip().lower()


def _unique(candidates, label, wanted):
    """Un candidat, et un seul. Zéro ou plusieurs sont deux erreurs distinctes."""
    if len(candidates) == 1:
        return candidates[0]
    if not candidates:
        raise ResolveError(u"{0} « {1} » introuvable dans la maquette.".format(label, wanted))
    noms = u", ".join(sorted(_name_of(item) for item in candidates))
    raise ResolveError(
        u"{0} « {1} » ambigu : {2} correspondances ({3}). Précisez le nom exact "
        u"dans la spécification.".format(label, wanted, len(candidates), noms)
    )


def _name_of(element):
    try:
        return element.Name
    except Exception:
        return u"?"


def _match(elements, wanted, label):
    """Correspondance exacte d'abord ; à défaut, correspondance partielle unique."""
    cible = normalize(wanted)
    exact = [item for item in elements if normalize(_name_of(item)) == cible]
    if exact:
        return _unique(exact, label, wanted)

    partiel = [item for item in elements if cible and cible in normalize(_name_of(item))]
    return _unique(partiel, label, wanted)


# ─────────────────────────────────────────────────────────────────────────
#  Document
# ─────────────────────────────────────────────────────────────────────────

def document_info(doc):
    if doc is None:
        return None
    try:
        chemin = doc.PathName or None
    except Exception:
        chemin = None
    return {
        "title": doc.Title,
        "path": chemin,
        "workshared": bool(doc.IsWorkshared),
    }


def _collect(doc, cls):
    return list(DB.FilteredElementCollector(doc).OfClass(cls).ToElements())


def linked_documents(doc):
    """Documents liés chargés, avec leur transformation vers les coordonnées
    de ``doc``.

    L'architecture n'est jamais fusionnée dans la maquette SSI — la convention
    BIM du projet la tient dans un fichier séparé, lié via ACC. Un local ou une
    porte de la maquette architecturale ne vit donc que dans ce document lié,
    dans son propre système de coordonnées : ignorer les liens revient à ne
    jamais trouver de local d'architecte, quelle que soit la maquette.
    """
    liens = []
    for instance in _collect(doc, DB.RevitLinkInstance):
        try:
            document_lie = instance.GetLinkDocument()
        except Exception:
            document_lie = None
        if document_lie is None:
            continue
        liens.append((document_lie, instance.GetTotalTransform()))
    return liens


# ─────────────────────────────────────────────────────────────────────────
#  Éléments visés par la spécification de l'Agent 1
# ─────────────────────────────────────────────────────────────────────────

def find_level(doc, token):
    return _match(_collect(doc, DB.Level), token, u"Niveau")


def find_view_family_type(doc, view_family):
    types = [
        vft for vft in _collect(doc, DB.ViewFamilyType)
        if vft.ViewFamily == view_family
    ]
    if not types:
        raise ResolveError(
            u"Aucun type de vue « {0} » dans la maquette.".format(view_family)
        )
    return types[0]


def views_by_name(doc):
    """Vues existantes, gabarits exclus, indexées par nom normalisé."""
    index = {}
    for view in _collect(doc, DB.View):
        if not view.IsTemplate:
            index[normalize(view.Name)] = view
    return index


def find_template(doc, name):
    gabarits = [view for view in _collect(doc, DB.View) if view.IsTemplate]
    return _match(gabarits, name, u"Gabarit de vue")


def find_filter(doc, name):
    return _match(_collect(doc, DB.ParameterFilterElement), name, u"Filtre")


def find_category(doc, label):
    """Catégorie Revit portant ce nom.

    La spécification nomme les catégories en français libre (« Détecteurs »,
    « Espaces »). On les cherche parmi les catégories réellement déclarées au
    document — donc dans la langue de l'installation. Rien n'est deviné : une
    catégorie qui ne se retrouve pas est une erreur, pas un repli sur une
    catégorie voisine.
    """
    categories = []
    for cat in doc.Settings.Categories:
        categories.append(cat)

    cible = normalize(label)
    exact = [cat for cat in categories if normalize(cat.Name) == cible]
    if len(exact) == 1:
        return exact[0]
    if len(exact) > 1:
        raise ResolveError(u"Catégorie « {0} » ambiguë.".format(label))

    raise ResolveError(
        u"Catégorie « {0} » inconnue de la maquette. La spécification de "
        u"l'Agent 1 nomme les catégories en clair ; elle ne porte aucune "
        u"correspondance vers les catégories Revit. Ajoutez-la au projet, ou "
        u"faites produire cette correspondance en amont.".format(label)
    )


def find_titleblock(doc):
    blocs = list(
        DB.FilteredElementCollector(doc)
        .OfCategory(DB.BuiltInCategory.OST_TitleBlocks)
        .WhereElementIsElementType()
        .ToElements()
    )
    if not blocs:
        raise ResolveError(
            u"Aucun cartouche chargé dans la maquette : les feuilles ne peuvent "
            u"pas être créées. Chargez le cartouche du bureau d'études."
        )
    return blocs[0]


def sheets_by_number(doc):
    index = {}
    for sheet in _collect(doc, DB.ViewSheet):
        index[normalize(sheet.SheetNumber)] = sheet
    return index


def schedules_by_name(doc):
    index = {}
    for schedule in _collect(doc, DB.ViewSchedule):
        if not schedule.IsTemplate:
            index[normalize(schedule.Name)] = schedule
    return index


# ─────────────────────────────────────────────────────────────────────────
#  Échelle
# ─────────────────────────────────────────────────────────────────────────

def parse_scale(text):
    """« 1:100 » → 100. Rend ``None`` sur toute autre écriture."""
    if not text:
        return None
    found = re.match(r"^\s*1\s*[:/]\s*(\d+)\s*$", u"{0}".format(text))
    return int(found.group(1)) if found else None


# ─────────────────────────────────────────────────────────────────────────
#  Paramètres partagés
# ─────────────────────────────────────────────────────────────────────────

def shared_parameters(element, prefix):
    """Paramètres de l'élément dont le nom commence par le préfixe du projet.

    Le préfixe n'est jamais codé en dur : il vient du ``project.md`` du projet,
    relayé par le travail. C'est ce qui permet au même script de servir un BE
    dont les paramètres s'appellent ``SSIP_`` et un autre en ``BYES_``.
    """
    valeurs = {}
    if not prefix:
        return valeurs

    for param in element.Parameters:
        try:
            nom = param.Definition.Name
        except Exception:
            continue
        if not nom or not nom.startswith(prefix):
            continue
        valeurs[nom] = _read(param)
    return valeurs


def _read(param):
    if not param.HasValue:
        return None
    kind = param.StorageType
    if kind == DB.StorageType.String:
        return param.AsString()
    if kind == DB.StorageType.Integer:
        return param.AsInteger()
    if kind == DB.StorageType.Double:
        return param.AsDouble()
    if kind == DB.StorageType.ElementId:
        return param.AsValueString()
    return None


def by_suffix(parameters, suffix):
    """Lit un paramètre par son suffixe, le préfixe étant propre au projet."""
    for nom, valeur in parameters.items():
        if nom.endswith(suffix):
            return valeur
    return None
