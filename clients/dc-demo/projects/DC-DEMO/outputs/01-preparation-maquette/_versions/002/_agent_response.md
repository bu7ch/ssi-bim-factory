# Résumé de l'analyse

J'ai analysé les documents fournis pour le projet **DC-DEMO** (Data Center de démonstration). Voici ce que j'ai compris et ce que je propose :

## Éléments identifiés
- **Projet** : DC-DEMO, data center fictif avec 2 bâtiments (DT01 technique, FOH accueil)
- **Niveaux** : 00 et 01 pour chaque bâtiment
- **Phasage** : DEMO.01 (DT01) et DEMO.02 (FOH)
- **Constructeur SSI** : CHUBB Aritech MxPro5
- **Préfixe paramètres partagés** : `BYES_`
- **8 feuilles** et **3 nomenclatures** définies dans la liste des livrables

## Points bloquants identifiés

**Documents absents :**
- `bim-convention.pdf` — **critique** : aucune règle de nommage des fichiers, vues, feuilles ou filtres n'est disponible
- `cctp.pdf` — absence signalée mais non bloquante pour la structure
- `ccfssi.pdf` — absence signalée mais non bloquante pour la structure

En l'absence de convention BIM, j'ai appliqué des **règles de nommage par analogie** avec le projet PAR14 documenté dans mon prompt système, tout en marquant clairement ces choix comme "à valider".

## Proposition de structure

Je propose une arborescence couvrant les thèmes SSI demandés (Zoning, SDI, SMSI, Extinction, Aspiration, Câblage), déclinée par niveau selon les livrables fournis. Les vues, gabarits et filtres sont nommés avec le préfixe `BYES_` conformément aux instructions projet.

---

```json
{
  "project_info": {
    "project_id": "DC-DEMO",
    "project_name": "Data Center de démonstration",
    "discipline": "SSI",
    "shared_parameter_prefix": "BYES_",
    "constructor": "CHUBB Aritech MxPro5",
    "phases": ["DEMO.01", "DEMO.02"],
    "buildings": ["DT01", "FOH"]
  },
  "project_tree": [
    {
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "00",
      "building": "DT01",
      "phase": "DEMO.01",
      "path": "SSI/Zoning/DT01/00"
    },
    {
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "01",
      "building": "DT01",
      "phase": "DEMO.01",
      "path": "SSI/Zoning/DT01/01"
    },
    {
      "discipline": "SSI",
      "theme": "SDI",
      "level": "00",
      "building": "DT01",
      "phase": "DEMO.01",
      "path": "SSI/SDI/DT01/00"
    },
    {
      "discipline": "SSI",
      "theme": "SDI",
      "level": "01",
      "building": "DT01",
      "phase": "DEMO.01",
      "path": "SSI/SDI/DT01/01"
    },
    {
      "discipline": "SSI",
      "theme": "SMSI",
      "level": "00",
      "building": "DT01",
      "phase": "DEMO.01",
      "path": "SSI/SMSI/DT01/00"
    },
    {
      "discipline": "SSI",
      "theme": "Extinction",
      "level": "00",
      "building": "DT01",
      "phase": "DEMO.01",
      "path": "SSI/Extinction/DT01/00"
    },
    {
      "discipline": "SSI",
      "theme": "Aspiration",
      "level": "00",
      "building": "DT01",
      "phase": "DEMO.01",
      "path": "SSI/Aspiration/DT01/00"
    },
    {
      "discipline": "SSI",
      "theme": "Cablage",
      "level": "00",
      "building": "DT01",
      "phase": "DEMO.01",
      "path": "SSI/Cablage/DT01/00"
    }
  ],
  "views": [
    {
      "id": "V-ZON-00",
      "name": "WIP_SSI_00_ZON-00_100_Zoning",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "00",
      "building": "DT01",
      "phase": "DEMO.01",
      "drawing_number": "ZON-00",
      "view_template": "BYES_SSI_Plan_Zoning",
      "filters": ["BYES_ZON_ZoneSDI", "BYES_ZON_ZoneExtinction"],
      "scale": "1:100",
      "naming_convention_source": "Analogie PAR14 §3bis.2 — Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue — À VALIDER"
    },
    {
      "id": "V-ZON-01",
      "name": "WIP_SSI_01_ZON-01_100_Zoning",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "Zoning",
      "level": "01",
      "building": "DT01",
      "phase": "DEMO.01",
      "drawing_number": "ZON-01",
      "view_template": "BYES_SSI_Plan_Zoning",
      "filters": ["BYES_ZON_ZoneSDI", "BYES_ZON_ZoneExtinction"],
      "scale": "1:100",
      "naming_convention_source": "Analogie PAR14 §3bis.2 — À VALIDER"
    },
    {
      "id": "V-SDI-00",
      "name": "WIP_SSI_00_SDI-00_100_Detection",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "SDI",
      "level": "00",
      "building": "DT01",
      "phase": "DEMO.01",
      "drawing_number": "SDI-00",
      "view_template": "BYES_SSI_Plan_SDI",
      "filters": ["BYES_SDI_TypeDetecteur", "BYES_SDI_ZoneDetection"],
      "scale": "1:100",
      "naming_convention_source": "Analogie PAR14 §3bis.2 — À VALIDER"
    },
    {
      "id": "V-SDI-01",
      "name": "WIP_SSI_01_SDI-01_100_Detection",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "SDI",
      "level": "01",
      "building": "DT01",
      "phase": "DEMO.01",
      "drawing_number": "SDI-01",
      "view_template": "BYES_SSI_Plan_SDI",
      "filters": ["BYES_SDI_TypeDetecteur", "BYES_SDI_ZoneDetection"],
      "scale": "1:100",
      "naming_convention_source": "Analogie PAR14 §3bis.2 — À VALIDER"
    },
    {
      "id": "V-SMSI-00",
      "name": "WIP_SSI_00_SMSI-00_100_SMSI",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "SMSI",
      "level": "00",
      "building": "DT01",
      "phase": "DEMO.01",
      "drawing_number": "SMSI-00",
      "view_template": "BYES_SSI_Plan_SMSI",
      "filters": ["BYES_SMSI_TypeEquipement", "BYES_SMSI_Fonction"],
      "scale": "1:100",
      "naming_convention_source": "Analogie PAR14 §3bis.2 — À VALIDER"
    },
    {
      "id": "V-EXT-00",
      "name": "WIP_SSI_00_EXT-00_100_Extinction",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "Extinction",
      "level": "00",
      "building": "DT01",
      "phase": "DEMO.01",
      "drawing_number": "EXT-00",
      "view_template": "BYES_SSI_Plan_Extinction",
      "filters": ["BYES_EXT_ZoneExtinction", "BYES_EXT_TypeAgent"],
      "scale": "1:100",
      "naming_convention_source": "Analogie PAR14 §3bis.2 — À VALIDER"
    },
    {
      "id": "V-ASP-00",
      "name": "WIP_SSI_00_ASP-00_100_Aspiration",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "Aspiration",
      "level": "00",
      "building": "DT01",
      "phase": "DEMO.01",
      "drawing_number": "ASP-00",
      "view_template": "BYES_SSI_Plan_Aspiration",
      "filters": ["BYES_ASP_ReseauAspiration", "BYES_ASP_TeteAspiration"],
      "scale": "1:100",
      "naming_convention_source": "Analogie PAR14 §3bis.2 — À VALIDER"
    },
    {
      "id": "V-CAB-00",
      "name": "WIP_SSI_00_CAB-00_100_Cablage",
      "state": "WIP",
      "discipline": "SSI",
      "theme": "Cablage",
      "level": "00",
      "building": "DT01",
      "phase": "DEMO.01",
      "drawing_number": "CAB-00",
      "view_template": "BYES_SSI_Plan_Cablage",
      "filters": ["BYES_CAB_Boucle", "BYES_CAB_TypeCable"],
      "scale": "1:100",
      "naming_convention_source": "Analogie PAR14 §3bis.2 — À VALIDER"
    }
  ],
  "view_templates": [
    {
      "id": "BYES_SSI_Plan_Zoning",
      "applies_to": ["Zoning"],
      "description": "Gabarit pour plans de zoning SSI — délimitation des zones de détection et d'extinction",
      "graphic_overrides": {
        "zones_detection": "aplat coloré par code zone",
        "zones_extinction": "hachures distinctives",
        "architecture": "demi-teinte"
      },
      "naming_convention_source": "Analogie PAR14 §3bis.5 — Entreprise_Description — À VALIDER"
    },
    {
      "id": "BYES_SSI_Plan_SDI",
      "applies_to": ["SDI"],
      "description": "Gabarit pour plans de détection incendie — détecteurs, déclencheurs manuels, diffuseurs",
      "graphic_overrides": {
        "detecteurs": "symbole plein, couleur par type",
        "declencheurs_manuels": "symbole DM normalisé",
        "diffuseurs_sonores": "symbole DS normalisé",
        "architecture": "demi-teinte"
      },
      "naming_convention_source": "Analogie PAR14 §3bis.5 — À VALIDER"
    },
    {
      "id": "BYES_SSI_Plan_SMSI",
      "applies_to": ["SMSI"],
      "description": "Gabarit pour plans SMSI — asservissements, DAS, compartimentage",
      "graphic_overrides": {
        "DAS": "symbole par fonction (clapet, volet, porte)",
        "liaisons_commande": "trait interrompu",
        "architecture": "demi-teinte"
      },
      "naming_convention_source": "Analogie PAR14 §3bis.5 — À VALIDER"
    },
    {
      "id": "BYES_SSI_Plan_Extinction",
      "applies_to": ["Extinction"],
      "description": "Gabarit pour plans extinction — bouteilles, buses, réseaux",
      "graphic_overrides": {
        "bouteilles": "symbole stockage agent",
        "buses": "symbole diffusion",
        "reseau_tuyauterie": "trait continu épais",
        "architecture": "demi-teinte"
      },
      "naming_convention_source": "Analogie PAR14 §3bis.5 — À VALIDER"
    },
    {
      "id": "BYES_SSI_Plan_Aspiration",
      "applies_to": ["Aspiration"],
      "description": "Gabarit pour plans détection par aspiration — centrales, réseaux de tubes, têtes",
      "graphic_overrides": {
        "centrale_aspiration": "symbole équipement",
        "reseau_tubes": "trait fin pointillé",
        "tetes_aspiration": "point de prélèvement",
        "architecture": "demi-teinte"
      },
      "naming_convention_source": "Analogie PAR14 §3bis.5 — À VALIDER"
    },
    {
      "id": "BYES_SSI_Plan_Cablage",
      "applies_to": ["Cablage"],
      "description": "Gabarit pour plans de câblage SSI — cheminements, boucles, raccordements",
      "graphic_overrides": {
        "cables_boucle": "couleur par numéro de boucle",
        "chemins_cables": "trait continu",
        "boites_derivation": "symbole boîte",
        "architecture": "demi-teinte"
      },
      "naming_convention_source": "Analogie PAR14 §3bis.5 — À VALIDER"
    }
  ],
  "filters": [
    {
      "id": "BYES_ZON_ZoneSDI",
      "rule": "parameter=BYES_Zone_Detection",
      "description": "Filtre par zone de détection incendie"
    },
    {
      "id": "BYES_ZON_ZoneExtinction",
      "rule": "parameter=BYES_Zone_Extinction",
      "description": "Filtre par zone d'extinction"
    },
    {
      "id": "BYES_SDI_TypeDetecteur",
      "rule": "parameter=BYES_Type_Detecteur",
      "description": "Filtre par type de détecteur (optique, thermique, multi-critères, aspiration)"
    },
    {
      "id": "BYES_SDI_ZoneDetection",
      "rule": "parameter=BYES_Zone_Detection",
      "description": "Filtre par zone de détection"
    },
    {
      "id": "BYES_SMSI_TypeEquipement",
      "rule": "parameter=BYES_Type_Equipement_SMSI",
      "description": "Filtre par type d'équipement SMSI (DAS, asservissement)"
    },
    {
      "id": "BYES_SMSI_Fonction",
      "rule": "parameter=BYES_Fonction_SMSI",
      "description": "Filtre par fonction SMSI (compartimentage, désenfumage, évacuation)"
    },
    {
      "id": "BYES_EXT_ZoneExtinction",
      "rule": "parameter=BYES_Zone_Extinction",
      "description": "Filtre par zone d'extinction"
    },
    {
      "id": "BYES_EXT_TypeAgent",
      "rule": "parameter=BYES_Agent_Extincteur",
      "description": "Filtre par type d'agent extincteur (gaz, eau, mousse)"
    },
    {
      "id": "BYES_ASP_ReseauAspiration",
      "rule": "parameter=BYES_Reseau_Aspiration",
      "description": "Filtre par réseau d'aspiration"
    },
    {
      "id": "BYES_ASP_TeteAspiration",
      "rule": "parameter=BYES_Tete_Aspiration",
      "description": "Filtre pour les têtes d'aspiration"
    },
    {
      "id": "BYES_CAB_Boucle",
      "rule": "parameter=BYES_Numero_Boucle",
      "description": "Filtre par numéro de boucle de détection"
    },
    {
      "id": "BYES_CAB_TypeCable",
      "rule": "parameter=BYES_Type_Cable",
      "description": "Filtre par type de câble (boucle, alimentation, commande)"
    }
  ],
  "sheets": [
    {
      "id": "SH-ZON-00",
      "number": "ZON-00",
      "title": "Plan de zoning — Niveau 00",
      "views": ["V-ZON-00"],
      "scale": "1:100",
      "source_deliverable": "deliverables-list.json#ZON-00"
    },
    {
      "id": "SH-ZON-01",
      "number": "ZON-01",
      "title": "Plan de zoning — Niveau 01",
      "views": ["V-ZON-01"],
      "scale": "1:100",
      "source_deliverable": "deliverables-list.json#ZON-01"
    },
    {
      "id": "SH-SDI-00",
      "number": "SDI-00",
      "title": "Plan SDI — Niveau 00",
      "views": ["V-SDI-00"],
      "scale": "1:100",
      "source_deliverable": "deliverables-list.json#SDI-00"
    },
    {
      "id": "SH-SDI-01",
      "number": "SDI-01",
      "title": "Plan SDI — Niveau 01",
      "views": ["V-SDI-01"],
      "scale": "1:100",
      "source_deliverable": "deliverables-list.json#SDI-01"
    },
    {
      "id": "SH-SMSI-00",
      "number": "SMSI-00",
      "title": "Plan SMSI — Niveau 00",
      "views": ["V-SMSI-00"],
      "scale": "1:100",
      "source_deliverable": "deliverables-list.json#SMSI-00"
    },
    {
      "id": "SH-EXT-00",
      "number": "EXT-00",
      "title": "Plan extinction — Niveau 00",
      "views": ["V-EXT-00"],
      "scale": "1:100",
      "source_deliverable": "deliverables-list.json#EXT-00"
    },
    {
      "id": "SH-ASP-00",
      "number": "ASP-00",
      "title": "Plan détection par aspiration — Niveau 00",
      "views": ["V-ASP-00"],
      "scale": "1:100",
      "source_deliverable": "deliverables-list.json#ASP-00"
    },
    {
      "id": "SH-CAB-00",
      "number": "CAB-00",
      "title": "Plan de câblage — Niveau 00",
      "views": ["V-CAB-00"],
      "scale": "1:100",
      "source_deliverable": "deliverables-list.json#CAB-00"
    }
  ],
  "schedules": [
    {
      "id": "NOM-SDI-EQUIPEMENTS",
      "name": "Nomenclature équipements SDI",
      "category": "Détecteurs",
      "fields": [
        "Type",
        "BYES_Adresse_SDI",
        "BYES_Numero_Boucle",
        "BYES_Zone_Detection",
        "Niveau",
        "Local"
      ],
      "grouping": "BYES_Numero_Boucle",
      "sorting": "BYES_Adresse_SDI",
      "source_deliverable": "deliverables-list.json#NOM-SDI-EQUIPEMENTS"
    },
    {
      "id": "NOM-EXT-EQUIPEMENTS",
      "name": "Nomenclature équipements extinction",
      "category": "Extinction",
      "fields": [
        "Type",
        "BYES_Zone_Extinction",
        "BYES_Agent_Extincteur",
        "Niveau",
        "Local"
      ],
      "grouping": "BYES_Zone_Extinction",
      "sorting": "Type",
      "source_deliverable": "deliverables-list.json#NOM-EXT-EQUIPEMENTS"
    },
    {
      "id": "NOM-ESPACES",
      "name": "Nomenclature des espaces SSI",
      "category": "Espaces",
      "fields": [
        "Nom",
        "Numéro",
        "Niveau",
        "Surface",
        "BYES_Hauteur_Utile",
        "BYES_Zone_Detection",
        "BYES_Zone_Extinction",
        "BYES_Type_Plafond"
      ],
      "grouping": "Niveau",
      "sorting": "Numéro",
      "source_deliverable": "deliverables-list.json#NOM-ESPACES"
    }
  ],
  "shared_parameters": [
    {
      "id": "BYES_Zone_Detection",
      "type": "Text",
      "group": "SSI",
      "description": "Code de la zone de détection incendie",
      "applies_to": ["Espaces", "Détecteurs", "Déclencheurs manuels"]
    },
    {
      "id": "BYES_Zone_Extinction",
      "type": "Text",
      "group": "SSI",
      "description": "Code de la zone d'extinction",
      "applies_to": ["Espaces", "Équipements extinction"]
    },
    {
      "id": "BYES_Adresse_SDI",
      "type": "Text",
      "group": "SSI",
      "description": "Adresse complète sur la boucle (format L{loop:02d}-{point:03d})",
      "applies_to": ["Détecteurs", "Déclencheurs manuels", "Diffuseurs sonores"]
    },
    {
      "id": "BYES_Numero_Boucle",
      "type": "Integer",
      "group": "SSI",
      "description": "Numéro de la boucle de détection",
      "applies_to": ["Détecteurs", "Déclencheurs manuels", "Câbles"]
    },
    {
      "id": "BYES_Type_Detecteur",
      "type": "Text",
      "group": "SSI",
      "description": "Type de détecteur (optique, thermique, multi-critères, aspiration)",
      "applies_to": ["Détecteurs"]
    },
    {
      "id": "BYES_Type_Equipement_SMSI",
      "type": "Text",
      "group": "SSI",
      "description": "Type d'équipement SMSI (DAS, module de commande, etc.)",
      "applies_to": ["Équipements SMSI"]
    },
    {
      "id": "BYES_Fonction_SMSI",
      "type": "Text",
      "group": "SSI",
      "description": "Fonction SMSI (compartimentage, désenfumage, évacuation)",
      "applies_to": ["Équipements SMSI"]
    },
    {
      "id": "BYES_Agent_Extincteur",
      "type": "Text",
      "group": "SSI",
      "description": "Type d'agent extincteur (gaz inerte, eau, mousse)",
      "applies_to": ["Équipements extinction"]
    },
    {
      "id": "BYES_Reseau_Aspiration",
      "type": "Text",
      "group": "SSI",
      "description": "Identifiant du réseau d'aspiration",
      "applies_to": ["Centrales aspiration", "Têtes aspiration"]
    },
    {
      "id": "BYES_Tete_Aspiration",
      "type": "Text",
      "group": "SSI",
      "description": "Identifiant de la tête d'aspiration",
      "applies_to": ["Têtes aspiration"]
    },
    {
      "id": "BYES_Type_Cable",
      "type": "Text",
      "group": "SSI",
      "description": "Type de câble (boucle, alimentation, commande)",
      "applies_to": ["Câbles"]
    },
    {
      "id": "BYES_Hauteur_Utile",
      "type": "Length",
      "group": "SSI",
      "description": "Hauteur utile de l'espace pour le calcul d'implantation des détecteurs",
      "applies_to": ["Espaces"]
    },
    {
      "id": "BYES_Type_Plafond",
      "type": "Text",
      "group": "SSI",
      "description": "Type de plafond (faux-plafond technique, acoustique, dalle brute)",
      "applies_to": ["Espaces"]
    },
    {
      "id": "BYES_Phase_Projet",
      "type": "Text",
      "group": "SSI",
      "description": "Phase du projet (DEMO.01, DEMO.02)",
      "applies_to": ["Tous les éléments SSI"]
    }
  ],
  "warnings": [
    "DOCUMENT ABSENT : bim-convention.pdf — Aucune convention BIM projet n'a été fournie. Les règles de nommage (vues, feuilles, fichiers, filtres) sont proposées par analogie avec le projet PAR14 (prompt système §3bis) et doivent être validées avant exécution.",
    "DOCUMENT ABSENT : cctp.pdf — Le CCTP est absent. Les choix techniques (types de détecteurs, zones d'extinction) devront être validés séparément.",
    "DOCUMENT ABSENT : ccfssi.pdf — Le Cahier des Charges Fonctionnel du SSI est absent. Le découpage en zones de détection et fonctions SMSI n'est pas prescrit et reste à définir.",
    "NOMMAGE DES VUES : En l'absence de convention BIM, l'état 'WIP' (Work In Progress) a été utilisé par défaut. Les états 'SHA' (partagé) ou 'PUB' (publié) seront appliqués selon la convention réelle du projet.",
    "LIVRABLES FOH ABSENTS : La liste des livrables fournie ne concerne que le bâtiment DT01 (phase DEMO.01). Aucune vue ni feuille n'a été créée pour le bâtiment FOH (phase DEMO.02). À compléter si nécessaire.",
    "CODE DISCIPLINE SSI : Aucun code originator/discipline spécifique au lot SSI n'est défini dans les documents fournis. Le préfixe 'SSI' a été utilisé dans les noms de vues — à confirmer avec le BIM Manager.",
    "NIVEAUX : Seuls les niveaux 00 et 01 sont couverts par les livrables fournis pour DT01. Si d'autres niveaux existent dans la maquette architecturale, ils devront être ajoutés manuellement.",
    "TÊTES D'ASPIRATION : Selon constructor-rules.md, les têtes d'aspiration sont comptées comme un point unique. Certaines gammes les comptent pour plusieurs points — à confirmer pour le calcul de charge des boucles (Agent 6).",
    "AGENT EXTINCTEUR NON ARRÊTÉ : Le type d'agent extincteur pour les salles serveurs n'est pas défini dans la fiche projet. Le paramètre BYES_Agent_Extincteur restera null jusqu'à confirmation."
  ]
}
```

---

## Questions de validation avant exécution

Avant que ce JSON ne soit transmis au script pyRevit/Dynamo, merci de confirmer :

1. **Convention de nommage des vues** : Le format `WIP_SSI_[Niveau]_[NumPlan]_[Echelle]_[Nom]` est-il acceptable, ou une autre convention doit-elle être appliquée ?

2. **Code discipline SSI** : Quel code originator/discipline doit être utilisé pour le lot SSI dans le nommage des fichiers Revit (ex : IMO, BYE, autre) ?

3. **Livrables FOH** : Faut-il créer des vues et feuilles pour le bâtiment FOH (phase DEMO.02) dès maintenant, ou cela sera-t-il traité dans une itération ultérieure ?

4. **Agent extincteur** : Quel type d'agent extincteur doit être utilisé pour les salles serveurs sous extinction gaz (gaz inerte type IG-541/IG-55, FM-200, Novec 1230, autre) ?