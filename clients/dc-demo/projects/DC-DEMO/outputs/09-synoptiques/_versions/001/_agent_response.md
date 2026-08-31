# Agent 9 — Génération des synoptiques

## Refus de démarrage

**Impossible de produire les synoptiques SSI : aucune sortie validée des Agents 3, 5, 6 et 7 n'est disponible.**

---

## Explication

L'Agent 9 "Génération des synoptiques" ne peut pas fonctionner sans :

1. **La sortie validée de l'Agent 3** — le zoning (ZD, ZMS, ZE) est nécessaire pour organiser les groupements visuels sur les synoptiques.
2. **La sortie validée de l'Agent 5** — la liste des équipements SSI (type, famille, paramètres) définit les nœuds à représenter.
3. **La sortie validée de l'Agent 6** — la topologie de câblage (boucles, liaisons) définit les arêtes du graphe.
4. **La sortie validée de l'Agent 7** — l'adressage des équipements fournit les labels à afficher sur chaque nœud.

Or, les quatre agents amont sont en statut **blocked** avec `ready_for_next_agent: false` :

| Agent | Statut | Raison du blocage |
|---|---|---|
| Agent 3 (Zoning) | `blocked` | Dépend de l'Agent 2 (espaces) non exécuté |
| Agent 5 (Implantation) | `blocked` | Dépend des Agents 3 et 4 non disponibles |
| Agent 6 (Câblage) | `blocked` | Dépend des Agents 3/5 + inventaire chemins de câbles non fourni |
| Agent 7 (Adressage) | `blocked` | Dépend de l'Agent 6 non disponible |

La chaîne de dépendances est rompue à la source : **l'Agent 2 (extraction des espaces) n'a pas été exécuté**.

---

## Ce qui manque

| Donnée requise | Source | Statut | Impact |
|---|---|---|---|
| Zoning SSI validé (`zones[]` + `space_zone_mapping`) | Agent 3 | **ABSENT** (blocked) | Bloquant — impossible de grouper les équipements par zone |
| Spécifications de placement validées (`placement_specifications[]`) | Agent 5 | **ABSENT** (blocked) | Bloquant — pas d'équipements à représenter |
| Topologie de câblage validée (`networks[]` avec `points_sequence`) | Agent 6 | **ABSENT** (blocked) | Bloquant — pas de boucles ni de liaisons à tracer |
| Adressage validé (`addressing[]`) | Agent 7 | **ABSENT** (blocked) | Bloquant — pas de labels d'adresse pour les nœuds |
| Vues de dessin (Drafting Views) créées | Agent 1 | **NON VÉRIFIÉ** | Bloquant — pas de vue cible pour placer les synoptiques |
| Bibliothèque de familles de détail 2D SSI | Projet Revit | **NON FOURNIE** | Bloquant — pas de symboles pour les équipements |

---

## Actions requises (dans l'ordre)

```
┌─────────────────────────────────────────────────────────────────┐
│  1. Exécuter l'Agent 2 sur le modèle Revit DC-DEMO              │
│     → Extraire la liste des espaces avec caractéristiques       │
│     → Valider la sortie (ready_for_next_agent: true)            │
├─────────────────────────────────────────────────────────────────┤
│  2. Exécuter l'Agent 3 avec la sortie validée de l'Agent 2      │
│     → Créer le zoning (ZD, ZMS, ZE, ZDA)                        │
│     → Valider la sortie (ready_for_next_agent: true)            │
├─────────────────────────────────────────────────────────────────┤
│  3. Exécuter l'Agent 4 avec les sorties validées des Agents 2/3 │
│     → Produire les fiches d'analyse de risques                  │
│     → Valider chaque fiche (to_validate: false)                 │
├─────────────────────────────────────────────────────────────────┤
│  4. Exécuter l'Agent 5 avec les sorties validées des Agents 3/4 │
│     → Produire les spécifications de placement                  │
│     → Valider la sortie (ready_for_next_agent: true)            │
├─────────────────────────────────────────────────────────────────┤
│  5. Exécuter l'Agent 6 avec les sorties validées des Agents 3/5 │
│     + Inventaire des chemins de câbles                          │
│     + Position des locaux techniques ECS/CMSI                   │
│     → Choisir un scénario topologique                           │
│     → Valider la sortie (ready_for_next_agent: true)            │
├─────────────────────────────────────────────────────────────────┤
│  6. Exécuter l'Agent 7 avec la sortie validée de l'Agent 6      │
│     → Produire l'adressage complet                              │
│     → Valider la sortie (ready_for_next_agent: true)            │
├─────────────────────────────────────────────────────────────────┤
│  7. Fournir la bibliothèque de familles de détail 2D SSI        │
│     → Liste des symboles disponibles pour les synoptiques       │
├─────────────────────────────────────────────────────────────────┤
│  8. Vérifier que l'Agent 1 a créé les vues de dessin cibles     │
│     → Drafting Views pour les synoptiques (SDI, SMSI, etc.)     │
├─────────────────────────────────────────────────────────────────┤
│  9. Relancer l'Agent 9 avec toutes les entrées validées         │
└─────────────────────────────────────────────────────────────────┘
```

---

## Informations de contexte récupérées (pour mémoire)

Bien que je ne puisse pas produire de synoptiques, j'ai pris connaissance du contexte projet :

**Projet : DC-DEMO (Data Center de démonstration fictif)**

| Élément | Valeur |
|---|---|
| Bâtiments | DT01 (technique, niveaux 00/01), FOH (accueil, niveaux 00/01) |
| Phases | DEMO.01 (DT01), DEMO.02 (FOH) |
| Préfixe paramètres partagés | `BYES_` |
| Constructeur SSI | CHUBB Aritech MxPro5 |
| Format d'adresse | `L{loop:02d}-{point:03d}` |
| Max points/boucle | 200 |

**Contraintes notées pour les synoptiques :**

| Contrainte | Impact sur les synoptiques |
|---|---|
| 2 salles serveurs sous extinction gaz | Synoptique Extinction dédié avec centrale, vannes, buses |
| Détection très-haute sensibilité (aspiration) | Synoptique Détection par aspiration avec unités VESDA et tubes |
| Une boucle ne mélange pas DEMO.01 et DEMO.02 | Synoptiques SDI distincts par phase |

---

## Synoptiques attendus pour DC-DEMO

D'après le contexte projet et les types de systèmes impliqués :

| Type | Bâtiment | Phase | Synoptique attendu | Vue cible attendue |
|---|---|---|---|---|
| SDI | DT01 | DEMO.01 | SYN-SDI-DT01 | DV_SYN_SDI_DT01 |
| SMSI | DT01 | DEMO.01 | SYN-SMSI-DT01 | DV_SYN_SMSI_DT01 |
| Extinction | DT01 | DEMO.01 | SYN-EXT-DT01 | DV_SYN_EXT_DT01 |
| Aspiration | DT01 | DEMO.01 | SYN-ASP-DT01 | DV_SYN_ASP_DT01 |
| SDI | FOH | DEMO.02 | SYN-SDI-FOH | DV_SYN_SDI_FOH |
| SMSI | FOH | DEMO.02 | SYN-SMSI-FOH | DV_SYN_SMSI_FOH |

**Note** : La liste définitive dépendra des équipements réellement implantés (Agent 5) et de la topologie retenue (Agent 6).

---

## Anticipation du traitement

Dès que les entrées validées seront disponibles, je produirai pour chaque synoptique :

### 1. Graphe topologique

```json
{
  "synoptic_id": "SYN-SDI-DT01",
  "type": "SDI",
  "target_drafting_view": "DV_SYN_SDI_DT01",
  "graph": {
    "nodes": [
      {
        "node_id": "N-ECS-DT01",
        "symbol_id": "SYM_ECS_STD",
        "label": "ECS DT01",
        "role": "root"
      },
      {
        "node_id": "N-EQ-xxx",
        "symbol_id": "SYM_DETECTOR_xxx",
        "label": "L01-011",
        "role": "endpoint"
      }
    ],
    "edges": [
      {
        "edge_id": "E-xxx",
        "from": "N-ECS-DT01",
        "to": "N-EQ-xxx",
        "type": "boucle_aller"
      }
    ]
  }
}
```

### 2. Règles de mise en page

| Paramètre | Valeur par défaut (à valider) |
|---|---|
| Orientation | Haut vers bas (`top_to_bottom`) |
| Position racine | Centre haut (`top_center`) |
| Groupement | Par zone de détection (`by_zone_detection`) |
| Représentation boucle | Boucle fermée avec retour visible |
| Espacement horizontal | 40 mm |
| Espacement vertical | 30 mm |

### 3. Mapping symboles attendu

| Type d'équipement | Symbol_id attendu |
|---|---|
| ECS / Tableau détection | `SYM_ECS_STD` |
| CMSI | `SYM_CMSI_STD` |
| Détecteur optique | `SYM_DETECTOR_OPTICAL` |
| Déclencheur manuel | `SYM_DM` |
| Indicateur d'action | `SYM_IA` |
| Tête d'aspiration | `SYM_ASPIRATION_HEAD` |
| Centrale d'extinction | `SYM_EXTINCTION_CENTRAL` |
| Buse d'extinction | `SYM_EXTINCTION_NOZZLE` |
| Zone (groupe) | `SYM_ZONE_GROUP` |

**Warning** : Sans la bibliothèque de familles de détail 2D, ces identifiants sont hypothétiques. Le mapping réel sera établi à partir de la liste fournie.

---

## Contrôles qualité prévus

| Contrôle | Type | Critère |
|---|---|---|
| Couverture équipements | Bloquant | Chaque équipement Agent 5 apparaît dans un synoptique |
| Couverture liaisons | Bloquant | Chaque câble Agent 6 représenté par une arête |
| Cohérence adresses | Bloquant | Chaque endpoint porte l'adresse Agent 7 |
| Symboles existants | Warning bloquant | Chaque `symbol_id` existe dans la bibliothèque |
| Vue cible existante | Bloquant | La `target_drafting_view` existe (Agent 1) |
| Cross-check triple | Bloquant | Quantités matchent Agents 5, 6, 7 |

---

## Documents absents — impact sur les propositions

| Document | Impact |
|---|---|
| `cctp.pdf` | Pas de format de synoptique imposé — layout par défaut avec mention "à valider" |
| `ccfssi.pdf` | Pas d'exigences de représentation spécifiques |
| `bim-convention.pdf` | Pas de convention de nommage des vues imposée |
| Bibliothèque symboles 2D | Bloquant — symboles génériques si non fournie |

---

## Sortie JSON

```json
{
  "agent": "Agent 9 - Génération des synoptiques",
  "status": "blocked",
  "blocking_reason": "Aucune sortie validée des Agents 3, 5, 6 et 7 disponible",
  "required_inputs": [
    "Agent 3 zones[] et space_zone_mapping avec ready_for_next_agent: true",
    "Agent 5 placement_specifications[] avec ready_for_next_agent: true",
    "Agent 6 networks[] avec points_sequence et ready_for_next_agent: true",
    "Agent 7 addressing[] avec ready_for_next_agent: true",
    "Agent 1 : vues de dessin (Drafting Views) créées pour les synoptiques",
    "Bibliothèque de familles de détail 2D SSI"
  ],
  "synoptics": [],
  "warnings": [
    "Sortie Agent 3 bloquée (dépend de l'Agent 2) — impossible de grouper les équipements par zone.",
    "Sortie Agent 5 bloquée (dépend des Agents 3 et 4) — pas d'équipements à représenter.",
    "Sortie Agent 6 bloquée (dépend des Agents 3/5 + données manquantes) — pas de topologie de câblage.",
    "Sortie Agent 7 bloquée (dépend de l'Agent 6) — pas d'adresses pour les labels.",
    "Bibliothèque de familles de détail 2D SSI non fournie — mapping symboles impossible.",
    "Vues de dessin cibles (Agent 1) non vérifiées — à confirmer avant exécution.",
    "CCTP et CCFSSI absents — les règles de mise en page seront des valeurs par défaut marquées 'à valider'."
  ],
  "qa_report": {
    "total_synoptics_produced": 0,
    "total_synoptics_expected": 6,
    "total_endpoints_across_synoptics": 0,
    "cross_check_with_agent5": "N/A",
    "cross_check_with_agent6": "N/A",
    "cross_check_with_agent7": "N/A",
    "ready_for_next_agent": false
  }
}
```