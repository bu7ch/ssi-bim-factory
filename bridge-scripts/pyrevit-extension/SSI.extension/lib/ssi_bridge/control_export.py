# -*- coding: utf-8 -*-
"""Export de contrôle — l'inventaire réel de la maquette, pour l'Agent 11.

Trois contrôles du §14 comparent les sorties JSON des agents à ce que la
maquette porte vraiment : paramètres partagés effectivement écrits,
correspondance base Revit ↔ JSON, collisions géométriques. Sans cet export,
l'Agent 11 les rend ``not_executed`` — et le dossier n'est pas livrable.

── Le script ne juge rien ───────────────────────────────────────────────
Il constate et rend. Il ne dit pas si un paramètre manquant est grave, ni si
une adresse divergente est une erreur de saisie ou un agent à relancer :
c'est le travail de ``conformity.ts`` puis de l'agent. Un export qui
pré-jugerait rendrait le contrôle circulaire, ce que tout l'Agent 11 cherche
justement à éviter.

── Comment les équipements SSI sont reconnus ────────────────────────────
Par le **préfixe des paramètres partagés du projet**, jamais par une liste de
catégories codée en dur. Un élément qui porte au moins un paramètre commençant
par ``DEMO_`` (ou ``SSIP_``, selon le projet) est du lot SSI. C'est la seule
règle qui survive au fait que chaque BE nomme ses familles autrement.

Conséquence assumée : un équipement SSI dont **aucun** paramètre partagé n'a
été écrit est invisible pour cet export. Ce n'est pas un angle mort silencieux
— c'est précisément ce que ``C-PARAMS-01`` doit constater, et le compte des
éléments balayés est rendu pour qu'on puisse s'en apercevoir.
"""

import datetime

from Autodesk.Revit import DB

from ssi_bridge import revit


# Un détecteur est censé se trouver *dans* un local et *sur* un plafond.
# Compter ces recouvrements-là comme des collisions noierait les vraies.
CATEGORIES_SPATIALES = [
    DB.BuiltInCategory.OST_Rooms,
    DB.BuiltInCategory.OST_MEPSpaces,
    DB.BuiltInCategory.OST_Areas,
]

PORTEE_COLLISIONS = (
    u"Équipements portant un paramètre partagé du projet, confrontés à tous les "
    u"éléments de modèle qui les recoupent — hors locaux, espaces et surfaces, et "
    u"hors élément hôte (un détecteur fixé à un plafond le recoupe par construction)."
)


def run(doc, job, report):
    """Inventorie la maquette. N'ouvre aucune transaction."""
    prefixe = job.prefix
    if not prefixe:
        report.failed(
            "export", "prefix",
            u"Aucun préfixe de paramètres partagés déclaré pour ce projet. "
            u"Sans lui, les équipements SSI ne peuvent pas être distingués du "
            u"reste de la maquette. Renseignez-le dans le project.md du projet.",
        )
        return None

    balayes = 0
    equipements = []

    for element in _model_elements(doc):
        balayes += 1
        parametres = revit.shared_parameters(element, prefixe)
        if not parametres:
            continue
        equipements.append(_describe(doc, element, parametres))

    report.note(
        u"{0} élément(s) de modèle balayé(s), {1} portant un paramètre « {2} ».".format(
            balayes, len(equipements), prefixe
        )
    )

    collisions = _collisions(doc, equipements, report)

    report.note(
        u"{0} recoupement(s) géométrique(s) relevé(s).".format(len(collisions))
    )

    return {
        "exported_at": datetime.datetime.now().isoformat(),
        "document": revit.document_info(doc),
        "shared_parameter_prefix": prefixe,
        "scanned_elements": balayes,
        "equipment": equipements,
        "collisions": collisions,
        "collision_scope": PORTEE_COLLISIONS,
    }


def _model_elements(doc):
    return (
        DB.FilteredElementCollector(doc)
        .WhereElementIsNotElementType()
        .WhereElementIsViewIndependent()
        .ToElements()
    )


def _describe(doc, element, parametres):
    """Ce qu'on retient d'un équipement. Les valeurs brutes, sans arbitrage."""
    return {
        "element_id": element.Id.IntegerValue,
        "category": _category_name(element),
        "family": _family_name(element),
        "type": _type_name(doc, element),
        "level": _level_name(doc, element),
        "space": _space_name(doc, element),
        "parameters": parametres,
        # Relevés par suffixe : le préfixe appartient au projet, pas au script.
        "address": revit.by_suffix(parametres, "_Adresse"),
        "loop": revit.by_suffix(parametres, "_Boucle"),
        "zone_detection": revit.by_suffix(parametres, "_Zone_Detection"),
    }


def _collisions(doc, equipements, report):
    """Recoupements entre chaque équipement SSI et le reste du modèle."""
    exclues = set()
    for categorie in CATEGORIES_SPATIALES:
        exclues.add(int(categorie))

    releves = []
    vus = set()

    for entree in equipements:
        element = doc.GetElement(DB.ElementId(entree["element_id"]))
        if element is None:
            continue

        hote = _host_id(element)

        try:
            candidats = (
                DB.FilteredElementCollector(doc)
                .WhereElementIsNotElementType()
                .WherePasses(DB.ElementIntersectsElementFilter(element))
                .ToElements()
            )
        except Exception as error:
            report.note(
                u"Recoupements non calculables pour l'élément {0} : {1}".format(
                    entree["element_id"], error
                )
            )
            continue

        for autre in candidats:
            if autre.Id == element.Id or autre.Id.IntegerValue == hote:
                continue

            categorie = autre.Category
            if categorie is None or categorie.CategoryType != DB.CategoryType.Model:
                continue
            if int(categorie.Id.IntegerValue) in exclues:
                continue

            paire = tuple(sorted([element.Id.IntegerValue, autre.Id.IntegerValue]))
            if paire in vus:
                continue
            vus.add(paire)

            releves.append({
                "a": entree["element_id"],
                "b": autre.Id.IntegerValue,
                "a_label": _label(entree),
                "b_label": u"{0} — {1}".format(
                    _category_name(autre), _family_name(autre)
                ),
            })

    return releves


def _label(entree):
    return u"{0} — {1}".format(
        entree.get("category") or u"?", entree.get("address") or entree.get("family") or u"?"
    )


# ─────────────────────────────────────────────────────────────────────────
#  Lectures défensives : un élément peut ne rien porter de tout cela
# ─────────────────────────────────────────────────────────────────────────

def _category_name(element):
    try:
        return element.Category.Name if element.Category else None
    except Exception:
        return None


def _family_name(element):
    try:
        return element.Symbol.FamilyName
    except Exception:
        try:
            return element.Name
        except Exception:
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


def _space_name(doc, element):
    try:
        emplacement = element.Location
        if not isinstance(emplacement, DB.LocationPoint):
            return None
        espace = doc.GetSpaceAtPoint(emplacement.Point)
        if espace is None:
            return None
        numero = espace.Number
        return numero if numero else espace.Name
    except Exception:
        return None


def _host_id(element):
    try:
        hote = element.Host
        return hote.Id.IntegerValue if hote else None
    except Exception:
        return None
