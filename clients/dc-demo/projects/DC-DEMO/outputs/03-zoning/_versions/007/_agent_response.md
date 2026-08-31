# Analyse et création du zoning SSI — Projet DC-DEMO

## Résumé de l'analyse

J'ai analysé la sortie validée de l'Agent 2 (`ready_for_next_agent: true`) contenant **6 espaces** sur le bâtiment DT01 (phase DEMO.01). Je vais créer les zones SSI conformément aux règles projet et aux principes du cahier des charges.

### Données d'entrée validées

| Paramètre | Valeur |
|---|---|
| Espaces validés | 6 |
| Bâtiment | DT01 |
| Phase | DEMO.01 |
| Niveaux | 00, 01 |
| Salles serveurs (extinction gaz) | 2 (SP-00-001, SP-00-002) |
| Préfixe paramètres partagés | `BYES_` |

### Documents de référence — Statut

| Document | Statut | Impact |
|---|---|---|
| CCTP | **ABSENT** | Règles par défaut appliquées — à valider |
| CCFSSI | **ABSENT** | Découpage ZMS par défaut — à valider |
| Convention BIM | **ABSENT** | Préfixe `BYES_` issu de project.md |

---

## Règles de zonage appliquées

En l'absence de CCTP et CCFSSI, j'applique les règles par défaut suivantes :

### Zones de Détection (ZD)
- **Règle appliquée** : une ZD par local (règle la plus restrictive par défaut)
- **Justification** : sans prescription CCTP, le découpage minimal garantit la traçabilité et la conformité NF S 61-970

### Zones de Mise en Sécurité (ZMS)
- **Règle appliquée** : une ZMS par bâtiment (DT01 complet)
- **Justification** : règle par défaut Data Center — tous les espaces d'un même bâtiment technique partagent les mêmes fonctions de mise en sécurité (compartimentage, désenfumage)

### Zones d'Extinction (ZE)
- **Règle appliquée** : une ZE par salle serveurs marquée `gas_extinction_zone: true`
- **Justification** : fiche projet indique "2 salles serveurs sous extinction gaz"
- **Agent extincteur** : non arrêté (marqué en warning)

### Zones de Détection Automatique (ZDA)
- **Règle appliquée** : non créées
- **Justification** : dépend du matériel constructeur (CHUBB Aritech MxPro5), pas de limitation ZDA documentée dans constructor-rules.md

---

## Sortie JSON — zones.json

```json
{
  "zones": [
    {
      "id": "ZD-DT01-00-001",
      "type": "ZD",
      "label": "Zone de Détection 001 - Salle serveurs A",
      "building": "DT01",
      "level": "00",
      "spaces": ["SP-00-001"],
      "rule_applied": "one_zd_per_space",
      "rule_source": "règle par défaut — à valider (CCTP absent)",
      "shared_parameters": {
        "BYES_Zone_Detection": "ZD-DT01-00-001",
        "BYES_Phase_Projet": "DEMO.01"
      }
    },
    {
      "id": "ZD-DT01-00-002",
      "type": "ZD",
      "label": "Zone de Détection 002 - Salle serveurs B",
      "building": "DT01",
      "level": "00",
      "spaces": ["SP-00-002"],
      "rule_applied": "one_zd_per_space",
      "rule_source": "règle par défaut — à valider (CCTP absent)",
      "shared_parameters": {
        "BYES_Zone_Detection": "ZD-DT01-00-002",
        "BYES_Phase_Projet": "DEMO.01"
      }
    },
    {
      "id": "ZD-DT01-00-003",
      "type": "ZD",
      "label": "Zone de Détection 003 - Local électrique TGBT",
      "building": "DT01",
      "level": "00",
      "spaces": ["SP-00-003"],
      "rule_applied": "one_zd_per_space",
      "rule_source": "règle par défaut — à valider (CCTP absent)",
      "shared_parameters": {
        "BYES_Zone_Detection": "ZD-DT01-00-003",
        "BYES_Phase_Projet": "DEMO.01"
      }
    },
    {
      "id": "ZD-DT01-00-004",
      "type": "ZD",
      "label": "Zone de Détection 004 - Circulation principale",
      "building": "DT01",
      "level": "00",
      "spaces": ["SP-00-004"],
      "rule_applied": "one_zd_per_space",
      "rule_source": "règle par défaut — à valider (CCTP absent)",
      "shared_parameters": {
        "BYES_Zone_Detection": "ZD-DT01-00-004",
        "BYES_Phase_Projet": "DEMO.01"
      }
    },
    {
      "id": "ZD-DT01-01-001",
      "type": "ZD",
      "label": "Zone de Détection 005 - Local CVC",
      "building": "DT01",
      "level": "01",
      "spaces": ["SP-01-101"],
      "rule_applied": "one_zd_per_space",
      "rule_source": "règle par défaut — à valider (CCTP absent)",
      "shared_parameters": {
        "BYES_Zone_Detection": "ZD-DT01-01-001",
        "BYES_Phase_Projet": "DEMO.01"
      }
    },
    {
      "id": "ZD-DT01-01-002",
      "type": "ZD",
      "label": "Zone de Détection 006 - Bureau supervision",
      "building": "DT01",
      "level": "01",
      "spaces": ["SP-01-102"],
      "rule_applied": "one_zd_per_space",
      "rule_source": "règle par défaut — à valider (CCTP absent)",
      "shared_parameters": {
        "BYES_Zone_Detection": "ZD-DT01-01-002",
        "BYES_Phase_Projet": "DEMO.01"
      }
    },
    {
      "id": "ZMS-DT01-001",
      "type": "ZMS",
      "label": "Zone de Mise en Sécurité 001 - Bâtiment DT01",
      "building": "DT01",
      "level": "ZZ",
      "spaces": ["SP-00-001", "SP-00-002", "SP-00-003", "SP-00-004", "SP-01-101", "SP-01-102"],
      "rule_applied": "one_zms_per_building",
      "rule_source": "règle par défaut Data Center — à valider (CCFSSI absent)",
      "shared_parameters": {
        "BYES_Zone_Mise_Securite": "ZMS-DT01-001",
        "BYES_Phase_Projet": "DEMO.01"
      }
    },
    {
      "id": "ZE-DT01-GAZ-001",
      "type": "ZE",
      "extinction_agent": "NON_DEFINI",
      "label": "Zone d'Extinction Gaz 001 - Salle serveurs A",
      "building": "DT01",
      "level": "00",
      "spaces": ["SP-00-001"],
      "rule_applied": "one_ze_per_data_hall",
      "rule_source": "fiche projet : 2 salles serveurs sous extinction gaz — agent extincteur à définir",
      "shared_parameters": {
        "BYES_Zone_Extinction": "ZE-DT01-GAZ-001",
        "BYES_Agent_Extincteur": null,
        "BYES_Phase_Projet": "DEMO.01"
      }
    },
    {
      "id": "ZE-DT01-GAZ-002",
      "type": "ZE",
      "extinction_agent": "NON_DEFINI",
      "label": "Zone d'Extinction Gaz 002 - Salle serveurs B",
      "building": "DT01",
      "level": "00",
      "spaces": ["SP-00-002"],
      "rule_applied": "one_ze_per_data_hall",
      "rule_source": "fiche projet : 2 salles serveurs sous extinction gaz — agent extincteur à définir",
      "shared_parameters": {
        "BYES_Zone_Extinction": "ZE-DT01-GAZ-002",
        "BYES_Agent_Extincteur": null,
        "BYES_Phase_Projet": "DEMO.01"
      }
    }
  ],
  "space_zone_mapping": {
    "SP-00-001": {
      "ZD": ["ZD-DT01-00-001"],
      "ZMS": ["ZMS-DT01-001"],
      "ZE": ["ZE-DT01-GAZ-001"]
    },
    "SP-00-002": {
      "ZD": ["ZD-DT01-00-002"],
      "ZMS": ["ZMS-DT01-001"],
      "ZE": ["ZE-DT01-GAZ-002"]
    },
    "SP-00-003": {
      "ZD": ["ZD-DT01-00-003"],
      "ZMS": ["ZMS-DT01-001"],
      "ZE": []
    },
    "SP-00-004": {
      "ZD": ["ZD-DT01-00-004"],
      "ZMS": ["ZMS-DT01-001"],
      "ZE": []
    },
    "SP-01-101": {
      "ZD": ["ZD-DT01-01-001"],
      "ZMS": ["ZMS-DT01-001"],
      "ZE": []
    },
    "SP-01-102": {
      "ZD": ["ZD-DT01-01-002"],
      "ZMS": ["ZMS-DT01-001"],
      "ZE": []
    }
  },
  "warnings": [
    "CCTP ABSENT : règle 'une ZD par local' appliquée par défaut. Un regroupement de ZD (par compartiment, par zone fonctionnelle) pourrait être envisagé si le CCTP le permet.",
    "CCFSSI ABSENT : règle 'une ZMS par bâtiment' appliquée par défaut. Si un découpage plus fin est attendu (par niveau, par compartiment coupe-feu), merci de fournir le CCFSSI.",
    "AGENT EXTINCTEUR NON ARRÊTÉ : les zones ZE-DT01-GAZ-001 et ZE-DT01-GAZ-002 ont un champ 'extinction_agent' à définir. La fiche projet mentionne une extinction gaz mais ne précise pas l'agent (NOVEC1230, FM200, IG55, etc.).",
    "Aucune ZDA créée : la gamme CHUBB Aritech MxPro5 ne documente pas de limitation ZDA dans constructor-rules.md. À confirmer si une granularité ZDA est requise.",
    "Convention BIM absente : le préfixe 'BYES_' est issu de project.md. Vérifier la conformité avec la convention BIM projet si elle existe."
  ],
  "qa_report": {
    "total_zones": {
      "ZD": 6,
      "ZMS": 1,
      "ZE": 2,
      "ZDA": 0
    },
    "spaces_covered": {
      "by_ZD": 6,
      "by_ZMS": 6,
      "by_ZE": 2
    },
    "spaces_without_zd": 0,
    "spaces_without_zms": 0,
    "checks": [
      {
        "check": "all_spaces_have_zd",
        "passed": true,
        "message": "6/6 espaces couverts par au moins une ZD"
      },
      {
        "check": "all_zones_non_empty",
        "passed": true,
        "message": "Toutes les zones contiennent au moins un espace"
      },
      {
        "check": "building_coherence",
        "passed": true,
        "message": "Toutes les zones sont bornées à un seul bâtiment (DT01)"
      },
      {
        "check": "phase_coherence",
        "passed": true,
        "message": "Tous les espaces d'une même zone partagent la même phase (DEMO.01)"
      },
      {
        "check": "ze_spaces_marked",
        "passed": true,
        "message": "Les 2 espaces en ZE ont bien gas_extinction_zone: true dans l'Agent 2"
      },
      {
        "check": "unique_zone_ids",
        "passed": true,
        "message": "Tous les identifiants de zone sont uniques"
      }
    ],
    "ready_for_next_agent": true
  }
}
```

---

## Synthèse du zoning

| Type de zone | Quantité | Périmètre |
|---|---|---|
| **ZD** (Zones de Détection) | 6 | 1 par local |
| **ZMS** (Zone de Mise en Sécurité) | 1 | Bâtiment DT01 complet |
| **ZE** (Zones d'Extinction) | 2 | 1 par salle serveurs |
| **ZDA** | 0 | Non applicable (matériel) |

### Couverture des espaces

| Espace | Niveau | ZD | ZMS | ZE |
|---|---|---|---|---|
| Salle serveurs A | 00 | ZD-DT01-00-001 | ZMS-DT01-001 | ZE-DT01-GAZ-001 |
| Salle serveurs B | 00 | ZD-DT01-00-002 | ZMS-DT01-001 | ZE-DT01-GAZ-002 |
| Local électrique TGBT | 00 | ZD-DT01-00-003 | ZMS-DT01-001 | — |
| Circulation principale | 00 | ZD-DT01-00-004 | ZMS-DT01-001 | — |
| Local CVC | 01 | ZD-DT01-01-001 | ZMS-DT01-001 | — |
| Bureau supervision | 01 | ZD-DT01-01-002 | ZMS-DT01-001 | — |

---

## Points à valider avant transmission à l'Agent 4

1. **Regroupement des ZD** : le découpage "une ZD par local" est-il conforme aux attentes projet, ou un regroupement (par compartiment, par fonction) est-il souhaité ?

2. **Découpage ZMS** : une seule ZMS pour tout le bâtiment DT01 est-elle suffisante, ou faut-il un découpage par niveau/compartiment coupe-feu ?

3. **Agent extincteur** : quel agent extincteur pour les zones ZE ? (NOVEC1230, FM200, IG55, Argonite, etc.)

4. **Exclusion confirmée** : la gaine technique GT1 (exclue par l'Agent 2) ne doit-elle effectivement pas avoir de ZD ?

---

*Sortie prête pour l'Agent 4 (analyse de risques) dès validation. Le script pyRevit/Dynamo peut consommer ce JSON pour créer les zones dans Revit et associer les paramètres partagés aux espaces.*