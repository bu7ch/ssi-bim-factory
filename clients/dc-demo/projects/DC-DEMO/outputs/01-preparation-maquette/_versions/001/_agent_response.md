# Résumé de l'analyse

J'ai analysé les documents fournis pour le projet **DC-DEMO** (Data Center de démonstration). Voici ce que j'ai compris et ce que je propose :

## Éléments identifiés

1. **Projet** : Data Center fictif avec 2 bâtiments (DT01 technique, FOH accueil), 2 niveaux chacun (00, 01)
2. **Phase couverte** : DEMO.01 uniquement (bâtiment DT01)
3. **Livrables demandés** : 8 feuilles (Zoning, SDI, SMSI, Extinction, Aspiration, Câblage) + 3 nomenclatures + 1 tableau de codification
4. **Constructeur SSI** : CHUBB Aritech MxPro5
5. **Préfixe paramètres partagés** : `BYES_`

## Documents manquants (signalés comme attendu)

- `bim-convention.pdf` : absence de règles de nommage officielles
- `cctp.pdf` : absence de prescriptions techniques contractuelles
- `ccfssi.pdf` : absence de prescriptions réglementaires spécifiques

En l'absence de convention BIM, je propose des règles de nommage cohérentes avec les bonnes pratiques observées sur des projets similaires (ex. DLR PAR14), **à valider avant exécution**.

---

## Proposition de spécification

```json
{
  "project_info": {
    "project_code": "DC-DEMO",
    "project_name": "Data Center de démonstration",
    "phase": "DEMO.01",
    "building": "DT01",
    "shared_parameter_prefix": "BYES_",
    "constructor": "CHUBB Aritech MxPro5"
  },
  "project_tree": [
    {
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "00",
      "building": "DT01",
      "path": "SSI/Zoning/DT01/00"
    },
    {
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "01",
      "building": "DT01",
      "path": "SSI/Zoning/DT01/01"
    },
    {
      "discipline": "SSI",
      "theme": "SDI",
      "level": "00",
      "building": "DT01",
      "path": "SSI/SDI/DT01/00"
    },
    {
      "discipline": "SSI",
      "theme": "SDI",
      "level": "01",
      "building": "DT01",
      "path": "SSI/SDI/DT01/01"
    },
    {
      "discipline": "SSI",
      "theme": "SMSI",
      "level": "00",
      "building": "DT01",
      "path": "SSI/SMSI/DT01/00"
    },
    {
      "discipline": "SSI",
      "theme": "Extinction",
      "level": "00",
      "building": "DT01",
      "path": "SSI/Extinction/DT01/00"
    },
    {
      "discipline": "SSI",
      "theme": "Aspiration",
      "level": "00",
      "building": "DT01",
      "path": "SSI/Aspiration/DT01/00"
    },
    {
      "discipline": "SSI",
      "theme": "Cablage",
      "level": "00",
      "building": "DT01",
      "path": "SSI/Cablage/DT01/00"
    }
  ],
  "views": [
    {
      "id": "V-ZON-00",
      "name": "WIP_SSI_00_ZON00_100_Zoning",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "00",
      "building": "DT01",
      "drawing_number": "ZON-00",
      "view_template": "BYES_SSI_Plan Zoning",
      "filters": ["BYES_SSI_ZoneDetection", "BYES_SSI_ZoneExtinction"],
      "scale": "1:100",
      "naming_convention_source": "proposition par défaut — Etat_Discipline_Niveau_NuméroPlan_Echelle_NomVue — à valider en l'absence de convention BIM"
    },
    {
      "id": "V-ZON-01",
      "name": "WIP_SSI_01_ZON01_100_Zoning",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "01",
      "building": "DT01",
      "drawing_number": "ZON-01",
      "view_template": "BYES_SSI_Plan Zoning",
      "filters": ["BYES_SSI_ZoneDetection", "BYES_SSI_ZoneExtinction"],
      "scale": "1:100",
      "naming_convention_source": "proposition par défaut — à valider"
    },
    {
      "id": "V-SDI-00",
      "name": "WIP_SSI_00_SDI00_100_Detection_Incendie",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "SDI",
      "level": "00",
      "building": "DT01",
      "drawing_number": "SDI-00",
      "view_template": "BYES_SSI_Plan SDI",
      "filters": ["BYES_SSI_ZoneDetection", "BYES_SSI_TypeDetecteur"],
      "scale": "1:100",
      "naming_convention_source": "proposition par défaut — à valider"
    },
    {
      "id": "V-SDI-01",
      "name": "WIP_SSI_01_SDI01_100_Detection_Incendie",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "SDI",
      "level": "01",
      "building": "DT01",
      "drawing_number": "SDI-01",
      "view_template": "BYES_SSI_Plan SDI",
      "filters": ["BYES_SSI_ZoneDetection", "BYES_SSI_TypeDetecteur"],
      "scale": "1:100",
      "naming_convention_source": "proposition par défaut — à valider"
    },
    {
      "id": "V-SMSI-00",
      "name": "WIP_SSI_00_SMSI00_100_Mise_en_Securite",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "SMSI",
      "level": "00",
      "building": "DT01",
      "drawing_number": "SMSI-00",
      "view_template": "BYES_SSI_Plan SMSI",
      "filters": ["BYES_SSI_DAS", "BYES_SSI_Compartimentage"],
      "scale": "1:100",
      "naming_convention_source": "proposition par défaut — à valider"
    },
    {
      "id": "V-EXT-00",
      "name": "WIP_SSI_00_EXT00_100_Extinction",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "Extinction",
      "level": "00",
      "building": "DT01",
      "drawing_number": "EXT-00",
      "view_template": "BYES_SSI_Plan Extinction",
      "filters": ["BYES_SSI_ZoneExtinction", "BYES_SSI_TypeExtincteur"],
      "scale": "1:100",
      "naming_convention_source": "proposition par défaut — à valider"
    },
    {
      "id": "V-ASP-00",
      "name": "WIP_SSI_00_ASP00_100_Detection_Aspiration",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "Aspiration",
      "level": "00",
      "building": "DT01",
      "drawing_number": "ASP-00",
      "view_template": "BYES_SSI_Plan Aspiration",
      "filters": ["BYES_SSI_ReseauAspiration"],
      "scale": "1:100",
      "naming_convention_source": "proposition par défaut — à valider"
    },
    {
      "id": "V-CAB-00",
      "name": "WIP_SSI_00_CAB00_100_Cablage",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "Cablage",
      "level": "00",
      "building": "DT01",
      "drawing_number": "CAB-00",
      "view_template": "BYES_SSI_Plan Cablage",
      "filters": ["BYES_SSI_Boucle", "BYES_SSI_CheminCable"],
      "scale": "1:100",
      "naming_convention_source": "proposition par défaut — à valider"
    }
  ],
  "view_templates": [
    {
      "id": "BYES_SSI_Plan Zoning",
      "applies_to": ["Zoning"],
      "description": "Gabarit pour plans de zoning SSI — affiche zones de détection et extinction par code couleur",
      "graphic_overrides_source": "à définir — aucune convention BIM fournie",
      "naming_convention_source": "proposition par défaut — Entreprise_Discipline_Description"
    },
    {
      "id": "BYES_SSI_Plan SDI",
      "applies_to": ["SDI"],
      "description": "Gabarit pour plans de détection incendie — affiche détecteurs, déclencheurs manuels, indicateurs d'action",
      "graphic_overrides_source": "à définir — aucune convention BIM fournie",
      "naming_convention_source": "proposition par défaut"
    },
    {
      "id": "BYES_SSI_Plan SMSI",
      "applies_to": ["SMSI"],
      "description": "Gabarit pour plans de mise en sécurité — affiche DAS, compartimentage, asservissements",
      "graphic_overrides_source": "à définir — aucune convention BIM fournie",
      "naming_convention_source": "proposition par défaut"
    },
    {
      "id": "BYES_SSI_Plan Extinction",
      "applies_to": ["Extinction"],
      "description": "Gabarit pour plans d'extinction — affiche buses, centrales, zones protégées",
      "graphic_overrides_source": "à définir — aucune convention BIM fournie",
      "naming_convention_source": "proposition par défaut"
    },
    {
      "id": "BYES_SSI_Plan Aspiration",
      "applies_to": ["Aspiration"],
      "description": "Gabarit pour plans de détection par aspiration — affiche réseau de tubes, têtes d'aspiration, centrale VESDA/équivalent",
      "graphic_overrides_source": "à définir — aucune convention BIM fournie",
      "naming_convention_source": "proposition par défaut"
    },
    {
      "id": "BYES_SSI_Plan Cablage",
      "applies_to": ["Cablage"],
      "description": "Gabarit pour plans de câblage — affiche cheminement des boucles, boîtes de jonction, chemins de câbles",
      "graphic_overrides_source": "à définir — aucune convention BIM fournie",
      "naming_convention_source": "proposition par défaut"
    }
  ],
  "filters": [
    {
      "id": "BYES_SSI_ZoneDetection",
      "rule": "parameter=BYES_Zone_Detection",
      "description": "Filtre par zone de détection — coloration par valeur du paramètre partagé BYES_Zone_Detection"
    },
    {
      "id": "BYES_SSI_ZoneExtinction",
      "rule": "parameter=BYES_Zone_Extinction",
      "description": "Filtre par zone d'extinction — coloration par valeur du paramètre partagé BYES_Zone_Extinction"
    },
    {
      "id": "BYES_SSI_TypeDetecteur",
      "rule": "parameter=Family.Name contains 'Detecteur'",
      "description": "Filtre par type de détecteur — différenciation visuelle optique/thermique/multi-critère"
    },
    {
      "id": "BYES_SSI_DAS",
      "rule": "parameter=BYES_Type_DAS",
      "description": "Filtre pour dispositifs actionnés de sécurité — portes CF, clapets, volets"
    },
    {
      "id": "BYES_SSI_Compartimentage",
      "rule": "parameter=BYES_Compartiment",
      "description": "Filtre par compartiment coupe-feu"
    },
    {
      "id": "BYES_SSI_TypeExtincteur",
      "rule": "parameter=Family.Name contains 'Buse' OR 'Sprinkler'",
      "description": "Filtre par type d'équipement d'extinction"
    },
    {
      "id": "BYES_SSI_ReseauAspiration",
      "rule": "parameter=BYES_Reseau_Aspiration",
      "description": "Filtre pour réseau de détection par aspiration"
    },
    {
      "id": "BYES_SSI_Boucle",
      "rule": "parameter=BYES_Boucle",
      "description": "Filtre par numéro de boucle SDI — coloration par boucle"
    },
    {
      "id": "BYES_SSI_CheminCable",
      "rule": "category=Chemin de câbles",
      "description": "Filtre pour chemins de câbles SSI"
    }
  ],
  "sheets": [
    {
      "id": "SH-ZON-00",
      "number": "ZON-00",
      "title": "Plan de zoning — Niveau 00",
      "views": ["V-ZON-00"],
      "source_deliverable": "deliverables-list.json#ZON-00",
      "scale": "1:100",
      "building": "DT01",
      "phase": "DEMO.01"
    },
    {
      "id": "SH-ZON-01",
      "number": "ZON-01",
      "title": "Plan de zoning — Niveau 01",
      "views": ["V-ZON-01"],
      "source_deliverable": "deliverables-list.json#ZON-01",
      "scale": "1:100",
      "building": "DT01",
      "phase": "DEMO.01"
    },
    {
      "id": "SH-SDI-00",
      "number": "SDI-00",
      "title": "Plan SDI — Niveau 00",
      "views": ["V-SDI-00"],
      "source_deliverable": "deliverables-list.json#SDI-00",
      "scale": "1:100",
      "building": "DT01",
      "phase": "DEMO.01"
    },
    {
      "id": "SH-SDI-01",
      "number": "SDI-01",
      "title": "Plan SDI — Niveau 01",
      "views": ["V-SDI-01"],
      "source_deliverable": "deliverables-list.json#SDI-01",
      "scale": "1:100",
      "building": "DT01",
      "phase": "DEMO.01"
    },
    {
      "id": "SH-SMSI-00",
      "number": "SMSI-00",
      "title": "Plan SMSI — Niveau 00",
      "views": ["V-SMSI-00"],
      "source_deliverable": "deliverables-list.json#SMSI-00",
      "scale": "1:100",
      "building": "DT01",
      "phase": "DEMO.01"
    },
    {
      "id": "SH-EXT-00",
      "number": "EXT-00",
      "title": "Plan extinction — Niveau 00",
      "views": ["V-EXT-00"],
      "source_deliverable": "deliverables-list.json#EXT-00",
      "scale": "1:100",
      "building": "DT01",
      "phase": "DEMO.01"
    },
    {
      "id": "SH-ASP-00",
      "number": "ASP-00",
      "title": "Plan détection par aspiration — Niveau 00",
      "views": ["V-ASP-00"],
      "source_deliverable": "deliverables-list.json#ASP-00",
      "scale": "1:100",
      "building": "DT01",
      "phase": "DEMO.01"
    },
    {
      "id": "SH-CAB-00",
      "number": "CAB-00",
      "title": "Plan de câblage — Niveau 00",
      "views": ["V-CAB-00"],
      "source_deliverable": "deliverables-list.json#CAB-00",
      "scale": "1:100",
      "building": "DT01",
      "phase": "DEMO.01"
    }
  ],
  "schedules": [
    {
      "id": "NOM-SDI-EQUIPEMENTS",
      "name": "Nomenclature équipements SDI",
      "category": "Détecteurs",
      "fields": [
        "Family",
        "Type",
        "BYES_Adresse_BUS",
        "BYES_Boucle",
        "BYES_Zone_Detection",
        "Level",
        "Room:Name",
        "Room:Number"
      ],
      "grouping": "BYES_Boucle",
      "scope": "projet complet",
      "source_deliverable": "deliverables-list.json#NOM-SDI-EQUIPEMENTS"
    },
    {
      "id": "NOM-EXT-EQUIPEMENTS",
      "name": "Nomenclature équipements extinction",
      "category": "Extinction",
      "fields": [
        "Family",
        "Type",
        "BYES_Zone_Extinction",
        "Level",
        "Room:Name",
        "Room:Number"
      ],
      "grouping": "BYES_Zone_Extinction",
      "scope": "projet complet",
      "source_deliverable": "deliverables-list.json#NOM-EXT-EQUIPEMENTS"
    },
    {
      "id": "NOM-ESPACES",
      "name": "Nomenclature des espaces SSI",
      "category": "Rooms",
      "fields": [
        "Number",
        "Name",
        "Level",
        "Area",
        "BYES_Zone_Detection",
        "BYES_Zone_Extinction",
        "BYES_Hauteur_Utile",
        "BYES_Type_Plafond"
      ],
      "grouping": "Level",
      "scope": "projet complet",
      "source_deliverable": "deliverables-list.json#NOM-ESPACES"
    }
  ],
  "shared_parameters": [
    {
      "id": "BYES_Zone_Detection",
      "type": "Text",
      "group": "SSI",
      "description": "Zone de détection incendie (ex: ZD-01)",
      "applies_to": ["Rooms", "Détecteurs", "Déclencheurs manuels"]
    },
    {
      "id": "BYES_Zone_Extinction",
      "type": "Text",
      "group": "SSI",
      "description": "Zone d'extinction (ex: ZE-01)",
      "applies_to": ["Rooms", "Buses", "Sprinklers"]
    },
    {
      "id": "BYES_Adresse_BUS",
      "type": "Text",
      "group": "SSI",
      "description": "Adresse complète sur le BUS SDI (format L{loop:02d}-{point:03d})",
      "applies_to": ["Détecteurs", "Déclencheurs manuels", "Modules"]
    },
    {
      "id": "BYES_Boucle",
      "type": "Integer",
      "group": "SSI",
      "description": "Numéro de boucle SDI",
      "applies_to": ["Détecteurs", "Déclencheurs manuels", "Modules"]
    },
    {
      "id": "BYES_Hauteur_Utile",
      "type": "Length",
      "group": "SSI",
      "description": "Hauteur utile du local pour dimensionnement détection",
      "applies_to": ["Rooms"]
    },
    {
      "id": "BYES_Type_Plafond",
      "type": "Text",
      "group": "SSI",
      "description": "Type de plafond (Faux-plafond technique, acoustique, Dalle brute)",
      "applies_to": ["Rooms"]
    },
    {
      "id": "BYES_Compartiment",
      "type": "Text",
      "group": "SSI",
      "description": "Identifiant du compartiment coupe-feu",
      "applies_to": ["Rooms", "Walls", "Doors"]
    },
    {
      "id": "BYES_Type_DAS",
      "type": "Text",
      "group": "SSI",
      "description": "Type de dispositif actionné de sécurité",
      "applies_to": ["Doors", "Clapets", "Volets"]
    },
    {
      "id": "BYES_Reseau_Aspiration",
      "type": "Text",
      "group": "SSI",
      "description": "Identifiant du réseau de détection par aspiration",
      "applies_to": ["Tubes aspiration", "Têtes aspiration", "Centrales VESDA"]
    },
    {
      "id": "BYES_Phase",
      "type": "Text",
      "group": "SSI",
      "description": "Phase de mise en service (DEMO.01, DEMO.02)",
      "applies_to": ["All categories"]
    }
  ],
  "codification_tables": [
    {
      "id": "CODIF-SSI-DEMO",
      "title": "Tableau de codification SSI",
      "scope": "projet complet",
      "structure": {
        "zones_detection": {
          "prefix": "ZD",
          "format": "ZD-{number:02d}",
          "description": "Zones de détection incendie"
        },
        "zones_extinction": {
          "prefix": "ZE",
          "format": "ZE-{number:02d}",
          "description": "Zones d'extinction"
        },
        "boucles": {
          "prefix": "L",
          "format": "L{number:02d}",
          "description": "Boucles de détection",
          "max_points": 200,
          "reserved_range": "001-010"
        },
        "adresses": {
          "format": "L{loop:02d}-{point:03d}",
          "description": "Adresses des équipements sur boucle",
          "source": "constructor-rules.md"
        }
      },
      "source_deliverable": "deliverables-list.json#CODIF-SSI-DEMO"
    }
  ],
  "levels_mapping": [
    {
      "level_code": "00",
      "level_name": "Niveau 00",
      "building": "DT01",
      "elevation": null,
      "ngf": null,
      "note": "Altimétrie non fournie dans les documents projet"
    },
    {
      "level_code": "01",
      "level_name": "Niveau 01",
      "building": "DT01",
      "elevation": null,
      "ngf": null,
      "note": "Altimétrie non fournie dans les documents projet"
    }
  ],
  "validation_checklist": [
    {
      "item": "Convention de nommage des vues",
      "status": "à valider",
      "current_value": "WIP_SSI_Niveau_NuméroPlan_Echelle_NomVue",
      "question": "Confirmer le format de nommage des vues en l'absence de convention BIM"
    },
    {
      "item": "Code discipline SSI",
      "status": "à valider",
      "current_value": "SSI",
      "question": "Aucun code discipline officiel trouvé — 'SSI' est-il acceptable ?"
    },
    {
      "item": "Numérotation des feuilles",
      "status": "à valider",
      "current_value": "ZON-00, SDI-00, etc.",
      "question": "Confirmer le format de numérotation des feuilles"
    },
    {
      "item": "Paramètres partagés",
      "status": "à valider",
      "current_value": "Liste proposée avec préfixe BYES_",
      "question": "Valider la liste des paramètres partagés avant création"
    }
  ],
  "warnings": [
    "Convention BIM (bim-convention.pdf) absente — toutes les règles de nommage sont des propositions par défaut à valider.",
    "CCTP (cctp.pdf) absent — aucune prescription technique contractuelle disponible pour validation des choix.",
    "CCFSSI (ccfssi.pdf) absent — aucune prescription réglementaire spécifique disponible.",
    "Altimétrie des niveaux non fournie — les élévations NGF restent à compléter depuis la maquette architecturale.",
    "Le bâtiment FOH (phase DEMO.02) n'est pas couvert par cette spécification — aucun livrable demandé pour cette phase.",
    "Aucune liste de familles Revit fournie — les catégories de nomenclatures sont basées sur des hypothèses génériques (Détecteurs, Extinction, Rooms).",
    "Les gabarits de vue (view_templates) sont définis sans surcharges graphiques précises — à compléter lors de la configuration Revit.",
    "Agent extincteur non arrêté pour les salles serveurs — le type d'extinction (gaz inerte, FM200, Novec, etc.) impactera les familles à utiliser.",
    "Détection très-haute sensibilité attendue en salles serveurs — à confirmer si détection par aspiration (VESDA) couvre l'ensemble ou si détection ponctuelle complémentaire requise.",
    "Contrainte de phasage (boucles non mixtes DEMO.01/DEMO.02) notée — à vérifier lors de l'affectation des équipements aux boucles (Agent 6)."
  ]
}
```

---

## Questions de validation avant exécution

Avant que cette spécification soit transmise au script pyRevit/Dynamo pour exécution, merci de confirmer :

1. **Nommage des vues** : Le format `WIP_SSI_Niveau_NuméroPlan_Echelle_NomVue` est-il acceptable ? Sinon, quel format adopter ?

2. **Code discipline** : L'utilisation de "SSI" comme code discipline est-elle validée ?

3. **Liste des paramètres partagés** : La liste proposée (BYES_Zone_Detection, BYES_Adresse_BUS, etc.) couvre-t-elle vos besoins ? Des paramètres manquent-ils ?

4. **Gabarits de vue** : Avez-vous des gabarits existants à réutiliser, ou dois-je détailler les surcharges graphiques à créer ?

5. **Familles Revit** : Pouvez-vous fournir la liste des familles SSI disponibles pour affiner les nomenclatures et filtres ?