# -*- coding: utf-8 -*-
"""Écriture dans la maquette : ce que tous les scripts d'exécution partagent.

── Les deux repères que le pont pose ────────────────────────────────────
La chaîne identifie ses objets par des repères — ``SP-00-101`` pour un local,
``EQ-SP-00-101-DM-1`` pour un équipement — qui n'existent que dans les JSON.
Sans les inscrire dans la maquette, aucun script aval ne peut retrouver ce
qu'un script amont a posé : l'Agent 7 ne saurait pas sur quel détecteur écrire
l'adresse ``L01-012``.

Le pont écrit donc deux paramètres partagés :

* ``{préfixe}Space_Ref`` sur les espaces — **déjà déclaré par la chaîne**,
  l'Agent 5 s'en sert pour rattacher un équipement à son local ;
* ``{préfixe}Repere`` sur les équipements — **convention propre au pont**,
  qu'aucun agent ne déclare. C'est la seule donnée que le pont ajoute de son
  chef, et elle est purement identifiante : elle ne décide de rien, elle rend
  adressable ce que la chaîne a déjà décidé.

Les deux doivent exister dans le fichier de paramètres partagés du projet.
Leur absence est un refus de démarrer, pas un contournement : sans eux, la
chaîne s'exécuterait une fois et deviendrait impossible à reprendre.
"""

from Autodesk.Revit import DB

from ssi_bridge import geometry
from ssi_bridge.revit import ResolveError, linked_documents, normalize


#: Suffixe du repère d'espace, posé par l'Agent 2 et lu par les Agents 3 et 5.
#: Déjà déclaré par la chaîne — l'Agent 5 s'en sert dans ses sorties.
SUFFIXE_ESPACE = "Space_Ref"

#: Suffixe du repère d'équipement, posé par l'Agent 6 et lu par l'Agent 7.
SUFFIXE_REPERE = "Repere"


# ─────────────────────────────────────────────────────────────────────────
#  Les paramètres que le pont invente
# ─────────────────────────────────────────────────────────────────────────
#
#  Tout ce qui suit est une **convention du pont**, qu'aucun agent ne déclare.
#  Le regroupement ici n'est pas cosmétique : c'est la liste exhaustive de ce
#  que le pont ajoute de son chef, et c'est le seul fichier à modifier si le
#  bureau d'études les nomme autrement.
#
#  ``Repere`` ci-dessus est identifiant : il rend adressable ce que la chaîne a
#  déjà décidé, il ne décide de rien. Les deux tables ci-dessous sont d'une
#  autre nature — elles **publient dans la maquette** des données qui vivaient
#  jusque-là dans les seuls JSON. Rien n'obligeait à les y mettre ; le bureau
#  d'études l'a demandé pour que l'analyse de risques et le bilan de puissance
#  soient lisibles au plan et exploitables en nomenclature.
#
#  Conséquence à connaître : ces paramètres doivent exister dans le fichier de
#  paramètres partagés du projet. Le pont ne les crée pas — créer un paramètre
#  partagé engage la charte BIM du BE, ce n'est pas à un script de le faire.

#: Agent 4 — l'analyse de risques, portée par les espaces.
SUFFIXES_RISQUE = {
    "local_type": "Type_Local",
    "surveillance_type": "Surveillance",
    "detector_type": "Type_Detection",
    "theoretical_quantity": "Quantite_Theorique",
}

#: Agent 10 — les consommations, portées par les **types** de famille.
SUFFIXES_PUISSANCE = {
    "standby": "Conso_Veille_mA",
    "alarm": "Conso_Alarme_mA",
    "reference": "Ref_Constructeur",
}

#: Agent 10 — le résultat du dimensionnement, porté par les informations projet.
SUFFIXES_AES = {
    "model": "AES_Modele",
    "capacity": "AES_Capacite_Ah",
    "standby_total": "Conso_Veille_Totale_mA",
    "alarm_total": "Conso_Alarme_Totale_mA",
}


# ─────────────────────────────────────────────────────────────────────────
#  Paramètres
# ─────────────────────────────────────────────────────────────────────────

def set_parameters(element, valeurs):
    """Écrit des paramètres par leur nom. Rend la liste des refus.

    Un paramètre absent ou en lecture seule n'est pas contourné : il remonte
    au rapport. Chercher un paramètre « approchant » écrirait une zone de
    détection dans un champ de commentaire, et personne ne s'en apercevrait
    avant la mise en service.
    """
    refus = []

    for nom, valeur in valeurs.items():
        if valeur is None:
            continue

        param = element.LookupParameter(nom)
        if param is None:
            refus.append(u"« {0} » n'existe pas sur cet élément".format(nom))
            continue
        if param.IsReadOnly:
            refus.append(u"« {0} » est en lecture seule".format(nom))
            continue

        try:
            _write(param, valeur)
        except Exception as error:
            refus.append(u"« {0} » refusé : {1}".format(nom, error))

    return refus


def _write(param, valeur):
    kind = param.StorageType
    if kind == DB.StorageType.String:
        param.Set(u"{0}".format(valeur))
    elif kind == DB.StorageType.Integer:
        param.Set(int(valeur))
    elif kind == DB.StorageType.Double:
        param.Set(float(valeur))
    else:
        param.Set(u"{0}".format(valeur))


def is_unitless(param):
    """Le paramètre est-il un nombre sans unité ?

    Écrire 0,35 dans un paramètre typé « intensité » ne pose pas 0,35 mA mais
    0,35 **ampère** : Revit interprète la valeur en unités internes. Le bilan
    de puissance sortirait mille fois trop grand, et la nomenclature qui le
    recompose n'y verrait rien — les chiffres seraient cohérents entre eux.

    Rend ``None`` quand l'API interrogée ne permet pas de trancher ; dans ce
    cas l'appelant écrit et le signale, plutôt que de refuser une maquette
    saine sur un doute de version.
    """
    definition = param.Definition

    # Revit 2021+ : types d'unités par ForgeTypeId.
    try:
        from Autodesk.Revit.DB import SpecTypeId
        return definition.GetDataType() == SpecTypeId.Number
    except Exception:
        pass

    # Versions antérieures : énumération ParameterType.
    try:
        return definition.ParameterType == DB.ParameterType.Number
    except Exception:
        return None


def project_info(doc):
    """Les informations du projet, porteuses des données de portée globale."""
    return doc.ProjectInformation


def symbols_by_type_name(doc):
    """Types de famille indexés par leur nom — « DO_STD », « ASP_HS_A10 »."""
    index = {}
    for symbole in DB.FilteredElementCollector(doc).OfClass(DB.FamilySymbol).ToElements():
        try:
            index[normalize(symbole.Name)] = symbole
        except Exception:
            continue
    return index


def require_parameter(doc, categorie, nom):
    """Vérifie qu'un paramètre existe sur au moins un élément de la catégorie.

    Appelé avant d'ouvrir la transaction : mieux vaut refuser de démarrer que
    poser cinquante équipements dont aucun ne porte son repère.
    """
    for element in (
        DB.FilteredElementCollector(doc)
        .OfCategory(categorie)
        .WhereElementIsNotElementType()
        .ToElements()
    ):
        if element.LookupParameter(nom) is not None:
            return True
    return False


# ─────────────────────────────────────────────────────────────────────────
#  Retrouver ce que la chaîne a posé
# ─────────────────────────────────────────────────────────────────────────

def spaces_by_ref(doc, prefix):
    """Espaces MEP indexés par leur repère de chaîne."""
    nom = prefix + SUFFIXE_ESPACE
    index = {}

    for space in _spaces(doc):
        param = space.LookupParameter(nom)
        if param is None or not param.HasValue:
            continue
        valeur = param.AsString()
        if valeur:
            index[valeur] = space
    return index


def spaces_by_number(doc):
    """Espaces MEP indexés par leur numéro, pour l'Agent 2 qui les crée."""
    index = {}
    for space in _spaces(doc):
        try:
            numero = space.Number
        except Exception:
            continue
        if numero:
            index[normalize(numero)] = space
    return index


def rooms_by_number(doc):
    """Locaux d'architecte, indexés par numéro.

    Ce sont eux qui donnent leur emplacement aux espaces MEP : un espace se
    crée en un point d'une zone close, et ce point, seul l'architecte l'a.

    L'architecture vit presque toujours dans un fichier lié, jamais fusionné
    à la maquette SSI — c'est ce que décrit la convention BIM du projet.
    Chaque local est donc rendu avec la transformation de son document
    d'origine : un point lu dans le lien ne veut rien dire tant qu'il n'est
    pas ramené dans les coordonnées de la maquette hôte.
    """
    index = {}
    documents = [(doc, DB.Transform.Identity)] + linked_documents(doc)
    for document, transform in documents:
        for room in (
            DB.FilteredElementCollector(document)
            .OfCategory(DB.BuiltInCategory.OST_Rooms)
            .WhereElementIsNotElementType()
            .ToElements()
        ):
            try:
                numero = room.Number
            except Exception:
                continue
            if numero and room.Area > 0:
                index.setdefault(normalize(numero), (room, transform))
    return index


def instances_by_ref(doc, prefix):
    """Équipements indexés par le repère que le pont leur a posé."""
    nom = prefix + SUFFIXE_REPERE
    index = {}

    for element in (
        DB.FilteredElementCollector(doc)
        .OfClass(DB.FamilyInstance)
        .WhereElementIsNotElementType()
        .ToElements()
    ):
        param = element.LookupParameter(nom)
        if param is None or not param.HasValue:
            continue
        valeur = param.AsString()
        if valeur:
            index[valeur] = element
    return index


def instances_in_space(doc, prefix, space_ref, family_name):
    """Instances d'une famille posées dans un local, dans un ordre stable.

    L'ordre est géométrique — abscisse, puis ordonnée, puis altitude — et non
    l'ordre de création : deux exécutions du pont doivent attribuer les mêmes
    repères aux mêmes équipements, sinon les adresses valsent d'une reprise à
    l'autre et le plan cesse de correspondre au terrain.
    """
    nom_espace = prefix + SUFFIXE_ESPACE
    trouvees = []

    for element in (
        DB.FilteredElementCollector(doc)
        .OfClass(DB.FamilyInstance)
        .WhereElementIsNotElementType()
        .ToElements()
    ):
        param = element.LookupParameter(nom_espace)
        if param is None or not param.HasValue or param.AsString() != space_ref:
            continue
        if family_name and normalize(_family_of(element)) != normalize(family_name):
            continue
        trouvees.append(element)

    return sorted(trouvees, key=_position_key)


def _position_key(element):
    point = location_point(element)
    return (round(point[0], 4), round(point[1], 4), round(point[2], 4)) if point else (0, 0, 0)


def _family_of(element):
    try:
        return element.Symbol.FamilyName
    except Exception:
        return u""


def location_point(element):
    try:
        emplacement = element.Location
        if isinstance(emplacement, DB.LocationPoint):
            return (emplacement.Point.X, emplacement.Point.Y, emplacement.Point.Z)
    except Exception:
        pass
    return None


def _spaces(doc):
    return (
        DB.FilteredElementCollector(doc)
        .OfCategory(DB.BuiltInCategory.OST_MEPSpaces)
        .WhereElementIsNotElementType()
        .ToElements()
    )


# ─────────────────────────────────────────────────────────────────────────
#  Familles
# ─────────────────────────────────────────────────────────────────────────

def find_family_symbol(doc, famille, type_famille):
    """Type de famille chargé au projet. Ni chargement, ni repli."""
    candidats = []
    for symbole in (
        DB.FilteredElementCollector(doc)
        .OfClass(DB.FamilySymbol)
        .ToElements()
    ):
        try:
            if normalize(symbole.FamilyName) != normalize(famille):
                continue
        except Exception:
            continue
        candidats.append(symbole)

    if not candidats:
        raise ResolveError(
            u"Famille « {0} » absente de la maquette. Le pont ne charge aucune "
            u"famille : c'est au BIM Manager de le faire, avec le contrôle qui "
            u"va avec.".format(famille)
        )

    if type_famille:
        exacts = [s for s in candidats if normalize(_symbol_name(s)) == normalize(type_famille)]
        if not exacts:
            noms = u", ".join(sorted(_symbol_name(s) for s in candidats))
            raise ResolveError(
                u"Type « {0} » absent de la famille « {1} » (types chargés : {2}).".format(
                    type_famille, famille, noms
                )
            )
        return exacts[0]

    return candidats[0]


def _symbol_name(symbole):
    try:
        return symbole.Name
    except Exception:
        return u"?"


def activate(symbole):
    """Un type non activé refuse d'être instancié, sans message utile."""
    if not symbole.IsActive:
        symbole.Activate()


# ─────────────────────────────────────────────────────────────────────────
#  Contour d'un local
# ─────────────────────────────────────────────────────────────────────────

def space_polygon(space):
    """Contour du local, en pieds, dans le plan horizontal.

    Seule la boucle extérieure est retenue : les îlots intérieurs — un noyau
    de circulation dans un plateau — mériteraient d'être exclus du calcul,
    mais leur traitement demande de savoir lequel est le contour et lesquels
    sont les trous. Le contour extérieur est la plus grande boucle ; les
    autres sont ignorées, et ``regular_grid`` peut donc poser un équipement
    dans un îlot. À vérifier à l'essai à blanc sur un plateau à noyau.
    """
    options = DB.SpatialElementBoundaryOptions()
    options.SpatialElementBoundaryLocation = DB.SpatialElementBoundaryLocation.Finish

    boucles = space.GetBoundarySegments(options)
    if not boucles:
        return []

    meilleure = []
    aire_max = -1.0

    for boucle in boucles:
        points = []
        for segment in boucle:
            courbe = segment.GetCurve()
            depart = courbe.GetEndPoint(0)
            points.append((depart.X, depart.Y))
        if len(points) < 3:
            continue
        aire = geometry.area(points)
        if aire > aire_max:
            aire_max = aire
            meilleure = points

    return meilleure


def space_elevation(space):
    """Altitude du sol du local."""
    try:
        return space.Level.Elevation + space.BaseOffset
    except Exception:
        try:
            return space.Level.Elevation
        except Exception:
            return 0.0
