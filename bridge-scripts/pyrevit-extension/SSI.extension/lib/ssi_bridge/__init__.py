# -*- coding: utf-8 -*-
"""Pont entre les spécifications JSON des agents SSI et la maquette Revit.

Ce paquet ne contient aucune décision métier. Tout ce qui relève du jugement —
quelle famille, quelle adresse, quelle zone — est déjà tranché dans les JSON
produits par les agents et validé par le projeteur.

La règle qui gouverne chaque module d'ici : **une donnée manquante est une
erreur, jamais une valeur par défaut**. Un script qui complète une catégorie
absente ou devine un niveau casse la traçabilité de la chaîne : la maquette ne
porterait plus ce que le projeteur a signé, et personne ne pourrait dire où la
divergence est née.

Compatibilité : écrit pour IronPython 2.7 comme pour CPython 3 — pyRevit peut
servir l'un ou l'autre selon l'installation. Pas de f-strings, pas d'annotations.
"""

__all__ = [
    "geometry", "job", "model", "report", "revit",
    "agent01", "agent02", "agent03", "agent04", "agent05", "agent06",
    "agent07", "agent08", "agent09", "agent10", "control_export",
]
