# Agent 5 — Implantation automatique

## Refus de démarrage

**Impossible de produire les spécifications de placement : aucune sortie validée des Agents 3 et 4 n'est disponible.**

---

### Explication

L'Agent 5 "Implantation automatique" ne peut pas fonctionner sans :

1. **L'analyse de risques validée par l'Agent 4** — les fiches d'analyse (type de détecteur, technologie, quantité théorique) sont indispensables pour savoir **quoi** placer dans chaque espace.
2. **Le zoning validé par l'Agent 3** — l'appartenance de chaque espace aux zones (ZD, ZMS, ZE) est nécessaire pour écrire les paramètres partagés sur chaque équipement et assurer la cohérence avec les équipements d'extinction.

Or :
- **Agent 3** : statut `blocked` avec `ready_for_next_agent: false` — dépend de l'Agent 2
- **Agent 4** : statut `blocked` avec `ready_for_next_agent: false` — dépend des Agents 2 et 3

La chaîne de dépendances est rompue à la source : **l'Agent 2 (extraction des espaces) n'a pas été exécuté.**

---

### Ce qui manque

| Donnée requise | Source | Statut | Impact |
|---|---|---|---|
| Fiches d'analyse de risques validées (`risk_analysis[]` avec `to_validate: false` sur tous les champs) | Agent 4 | **ABSENT** (blocked) | Bloquant — pas de base pour les règles de placement |
| Zoning SSI validé (`zones[]` + `space_zone_mapping`) | Agent 3 | **ABSENT** (blocked) | Bloquant — impossible d'écrire les paramètres partagés de zone |
| Liste des espaces avec caractéristiques physiques | Agent 2 | **ABSENT** | Bloquant (cascade) |
| Liste des familles Revit chargées dans le projet | Projet Revit | **NON FOURNIE** | Bloquant — mapping famille impossible |
| CCTP applicable | Dossier projet | **ABSENT** | Non bloquant — règles générales SSI avec mention "à valider" |
| CCFSSI applicable | Dossier projet | **ABSENT** | Non bloquant — règles générales SSI avec mention "à valider" |

---

### Actions requises (dans l'ordre)

```
┌─────────────────────────────────────────────────────────────────┐
│  1. Exécuter l'Agent 2 sur le modèle Revit DC-DEMO              │
│     → Extraire la liste des espaces avec caractéristiques       │
│     → Valider la sortie (ready_for_next_agent: true)            │
├─────────────────────────────────────────────────────────────────┤
│  2. Exécuter l'Agent 3 avec la sortie validée de l'Agent 2      │
│     → Créer le zoning (ZD, ZMS, ZE)                             │
│     → Valider la sortie (ready_for_next_agent: true)            │
├─────────────────────────────────────────────────────────────────┤
│  3. Exécuter l'Agent 4 avec les sorties validées des Agents 2/3 │
│     → Produire les fiches d'analyse de risques                  │
│     → Valider chaque fiche (to_validate: false)                 │
├─────────────────────────────────────────────────────────────────┤
│  4. Fournir la liste des familles Revit SSI chargées            │
│     → Export JSON ou texte des familles du projet               │
├─────────────────────────────────────────────────────────────────┤
│  5. Relancer l'Agent 5 avec :                                   │
│     - Sortie validée Agent 3 (zones.json)                       │
│     - Sortie validée Agent 4 (risk_analysis.json)               │
│     - Liste des familles Revit                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

### Informations de contexte récupérées (pour mémoire)

Bien que je ne puisse pas produire de spécifications de placement, j'ai pris connaissance du contexte projet pour préparer l'exécution future :

**Projet : DC-DEMO (Data Center de démonstration fictif)**

| Élément | Valeur |
|---|---|
| Bâtiments | DT01 (technique, niveaux 00/01), FOH (accueil, niveaux 00/01) |
| Phases | DEMO.01 (DT01), DEMO.02 (FOH) |
| Préfixe paramètres partagés | `BYES_` |
| Constructeur SSI | CHUBB Aritech MxPro5 |

**Contraintes notées pour l'implantation :**

| Contrainte | Impact sur l'implantation |
|---|---|
| 2 salles serveurs sous extinction gaz | Placement de buses d'extinction selon grille plafond — quantité dépendante du dimensionnement Agent 10 |
| Détection très-haute sensibilité dans les salles serveurs | Réseau d'aspiration : points d'échantillonnage sous faux-plafond + reprise CTA |
| Faux-plafond technique dans les salles serveurs (hauteur brute − 0.60 m) | Détecteurs/points d'aspiration positionnés sous faux-plafond, pas en dalle |
| Une boucle de câblage ne mélange pas DEMO.01 et DEMO.02 | Paramètre `BYES_Phase` cohérent sur tous les équipements d'un même local |

**Règles de complétion des espaces (issues de project.md) :**

| Mot-clé | Hauteur utile | Type de plafond |
|---|---|---|
| Salle serveurs | hauteur brute − 0.60 m | Faux-plafond technique |
| Bureau, Accueil | 2.50 m | Faux-plafond acoustique |
| Local | hauteur brute | Dalle brute |
| Circulation | hauteur brute − 0.30 m | Faux-plafond acoustique |

---

### Anticipation du traitement

Dès que les entrées validées seront disponibles, je produirai pour chaque espace :

#### 1. Spécifications de placement par type d'équipement

| Type d'équipement | Règles de placement anticipées (DC-DEMO) |
|---|---|
| **Détection par aspiration** | Réseau double échantillonnage : grille sous faux-plafond (espacement ≤ 12 m pour H ≤ 4 m) + point en reprise CTA |
| **Détecteurs ponctuels** | Grille régulière au plafond, espacement selon hauteur et technologie |
| **DM** | À chaque issue, côté ouvrant, hauteur 1.30 m (règle générale, CCTP absent) |
| **IA** | À l'entrée du local, hors circulation si possible, hauteur 2.20 m |
| **Buses d'extinction** | Grille régulière au plafond, quantité `computed_from_volume` (Agent 10) |

#### 2. Mapping familles Revit

Sans la liste des familles chargées, j'utiliserai des identifiants génériques :

```json
{
  "smoke_detector_optical": "FAMILY_TO_DEFINE_smoke_detector_optical",
  "aspiration_network": "FAMILY_TO_DEFINE_aspiration_network",
  "manual_call_point": "FAMILY_TO_DEFINE_manual_call_point",
  "action_indicator": "FAMILY_TO_DEFINE_action_indicator",
  "extinction_nozzle": "FAMILY_TO_DEFINE_extinction_nozzle"
}
```

→ **Warning bloquant** : Dynamo ne pourra pas exécuter tant que les familles réelles ne seront pas mappées.

#### 3. Paramètres partagés à écrire

Chaque équipement portera :
- `BYES_Zone_Detection` : identifiant ZD issu de l'Agent 3
- `BYES_Extinction_Zone` (si applicable) : identifiant ZE issu de l'Agent 3
- `BYES_Phase` : phase du local (DEMO.01 ou DEMO.02)
- `BYES_Space_Ref` : identifiant unique de l'espace

---

### Documents absents — impact sur les propositions

| Document | Impact |
|---|---|
| `cctp.pdf` | Toutes les règles de placement seront des règles générales SSI marquées `to_validate: true` avec la mention "en l'absence de prescription projet" |
| `ccfssi.pdf` | Idem — aucune contrainte fonctionnelle projet disponible |
| `bim-convention.pdf` | Pas d'impact direct sur l'implantation — impact potentiel sur les noms de familles attendus |

---

### Sortie JSON

```json
{
  "agent": "Agent 5 - Implantation automatique",
  "status": "blocked",
  "blocking_reason": "Aucune sortie validée des Agents 3 et 4 disponible",
  "required_inputs": [
    "Agent 3 zones[] et space_zone_mapping avec ready_for_next_agent: true",
    "Agent 4 risk_analysis[] avec tous les champs to_validate: false",
    "Liste des familles Revit SSI chargées dans le projet"
  ],
  "placement_specifications": [],
  "family_mapping": {},
  "warnings": [
    "Sortie Agent 3 bloquée (dépend de l'Agent 2) — impossible d'associer les équipements aux zones.",
    "Sortie Agent 4 bloquée (dépend des Agents 2 et 3) — impossible de déterminer les équipements à placer.",
    "Liste des familles Revit non fournie — mapping famille impossible, Dynamo ne pourra pas exécuter.",
    "CCTP et CCFSSI absents — les règles de placement seront des règles générales SSI marquées 'à valider' une fois l'analyse possible."
  ],
  "qa_report": {
    "total_spaces_processed": 0,
    "total_equipment_specified": 0,
    "families_missing_in_project": "N/A",
    "spaces_with_incomplete_placement": 0,
    "ready_for_next_agent": false
  }
}
```