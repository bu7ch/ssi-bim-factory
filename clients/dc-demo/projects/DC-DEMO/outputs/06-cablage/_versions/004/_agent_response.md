# Agent 6 — Câblage

## Refus de démarrage

**Impossible de produire les spécifications de câblage : aucune sortie validée des Agents 3 et 5 n'est disponible.**

---

### Explication

L'Agent 6 "Câblage" ne peut pas fonctionner sans :

1. **La spécification de placement validée par l'Agent 5** — la liste des équipements SSI (détecteurs, DM, IA, buses, réseaux d'aspiration) avec leur position, type et paramètres partagés est indispensable pour savoir **quoi** câbler et **où**.
2. **Le zoning validé par l'Agent 3** — l'appartenance de chaque équipement aux zones (ZD, ZMS, ZE) est nécessaire pour organiser les boucles de manière cohérente avec le découpage fonctionnel du bâtiment.
3. **L'inventaire des chemins de câbles existants** — l'agent ne peut pas router sans connaître le réseau de chemins de câbles disponible dans la maquette.
4. **La position des locaux techniques ECS/CMSI** — l'agent ne sait pas où arrivent les boucles sans cette information.

Or :
- **Agent 5** : statut `blocked` avec `ready_for_next_agent: false` — dépend des Agents 3 et 4
- **Agent 3** : statut `blocked` avec `ready_for_next_agent: false` — dépend de l'Agent 2
- **Inventaire des chemins de câbles** : **NON FOURNI**
- **Position des locaux techniques** : **NON FOURNIE**

La chaîne de dépendances est rompue à la source : **l'Agent 2 (extraction des espaces) n'a pas été exécuté**, et les données d'infrastructure de câblage n'ont pas été exportées du modèle Revit.

---

### Ce qui manque

| Donnée requise | Source | Statut | Impact |
|---|---|---|---|
| Spécifications de placement validées (`placement_specifications[]` avec `ready_for_next_agent: true`) | Agent 5 | **ABSENT** (blocked) | Bloquant — pas d'équipements à câbler |
| Zoning SSI validé (`zones[]` + `space_zone_mapping`) | Agent 3 | **ABSENT** (blocked) | Bloquant — impossible d'organiser les boucles par zone |
| Inventaire des chemins de câbles existants | Export Dynamo depuis Revit | **NON FOURNI** | Bloquant — impossible de router sans chemins |
| Position des locaux techniques ECS/CMSI | Export Dynamo ou manuel | **NON FOURNIE** | Bloquant — impossible de définir les points d'arrivée des boucles |
| Liste des espaces avec caractéristiques physiques | Agent 2 | **ABSENT** | Bloquant (cascade) |
| CCTP applicable | Dossier projet | **ABSENT** | Non bloquant — types de câbles par défaut avec mention "à valider" |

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
│  4. Exécuter l'Agent 5 avec les sorties validées des Agents 3/4 │
│     → Produire les spécifications de placement                  │
│     → Valider la sortie (ready_for_next_agent: true)            │
├─────────────────────────────────────────────────────────────────┤
│  5. Exécuter le script Dynamo d'extraction des chemins de câbles│
│     → Exporter l'inventaire JSON des Cable Tray / Conduit       │
│     → Inclure : id, niveau, bâtiment, connexions, capacité      │
├─────────────────────────────────────────────────────────────────┤
│  6. Fournir la position des locaux techniques ECS/CMSI          │
│     → Identifiants des espaces où sont installés les tableaux   │
├─────────────────────────────────────────────────────────────────┤
│  7. Relancer l'Agent 6 avec :                                   │
│     - Sortie validée Agent 5 (placement_specifications.json)    │
│     - Sortie validée Agent 3 (zones.json)                       │
│     - Inventaire des chemins de câbles                          │
│     - Position des locaux techniques                            │
└─────────────────────────────────────────────────────────────────┘
```

---

### Informations de contexte récupérées (pour mémoire)

Bien que je ne puisse pas produire de spécifications de câblage, j'ai pris connaissance du contexte projet pour préparer l'exécution future :

**Projet : DC-DEMO (Data Center de démonstration fictif)**

| Élément | Valeur |
|---|---|
| Bâtiments | DT01 (technique, niveaux 00/01), FOH (accueil, niveaux 00/01) |
| Phases | DEMO.01 (DT01), DEMO.02 (FOH) |
| Préfixe paramètres partagés | `BYES_` |
| Constructeur SSI | CHUBB Aritech MxPro5 |
| Limite points/boucle | 200 (constructeur) |
| Nombre maximal de BUS | 2 |
| Nombre maximal de lignes par BUS | 4 |

**Contraintes notées pour le câblage :**

| Contrainte | Impact sur le câblage |
|---|---|
| Une boucle ne mélange pas DEMO.01 et DEMO.02 | Les boucles DT01 sont strictement séparées des boucles FOH |
| 2 salles serveurs sous extinction gaz | Réseau extinction avec liaisons dédiées vers centrale d'extinction |
| Détection très-haute sensibilité | Réseau d'aspiration : têtes comptées comme 1 point par défaut (à confirmer) |

---

### Anticipation du traitement — Phase A (Scénarios topologiques)

Dès que les entrées validées seront disponibles, je proposerai des scénarios topologiques pour chaque réseau SSI. Voici les options que j'envisage pour DC-DEMO :

#### Réseau SDI (Système de Détection Incendie)

| Scénario | Stratégie | Avantages anticipés | Inconvénients anticipés |
|---|---|---|---|
| S1 | Une boucle par bâtiment | Simple, cohérent avec le phasage | Charge potentiellement élevée si beaucoup d'équipements |
| S2 | Une boucle par niveau | Moins de tirages verticaux | Mélange de phases si un niveau couvre plusieurs bâtiments |
| S3 | Deux boucles par bâtiment (redondance) | Haute disponibilité Data Center, charge réduite par boucle | Câblage plus long, coût supérieur |

**Recommandation prévisionnelle** : Pour un Data Center, S3 (redondance) est généralement préférable. Toutefois, avec seulement 2 bâtiments et une limite de 200 points/boucle (constructeur MxPro5), S1 pourrait suffire si la charge reste modérée.

#### Réseau SMSI (Système de Mise en Sécurité Incendie)

| Scénario | Stratégie |
|---|---|
| SMSI-S1 | Une ligne par bâtiment vers CMSI centralisé |
| SMSI-S2 | CMSI décentralisé par bâtiment |

**Note** : Le choix dépend de l'architecture CMSI retenue (non fournie).

#### Réseau Extinction

| Scénario | Stratégie |
|---|---|
| EXT-S1 | Une ligne par zone d'extinction (ZE-xx-yy) |

**Note** : Les liaisons extinction sont généralement directes (centrale → dispositifs de la zone). Pas de choix topologique complexe.

#### Réseau Détection par aspiration

| Scénario | Stratégie |
|---|---|
| ASP-S1 | Chaque tête d'aspiration = 1 point sur la boucle SDI |

**Note** : La détection par aspiration est électriquement reliée à l'ECS via la boucle SDI. La topologie suit celle du SDI.

---

### Anticipation du traitement — Phase B (Spécification complète)

Une fois le scénario choisi par le projeteur, je produirai :

#### 1. Association équipement → boucle

Chaque équipement de l'Agent 5 sera associé à une boucle :

```json
{
  "loop_id": "SDI-DT01-L1",
  "equipment_ref": "EQ-SP-00-xxx-type",
  "cable_segment_id": "CBL-SDI-DT01-L1-001"
}
```

#### 2. Séquence de chemins de câbles pour chaque câble

Chaque câble empruntera une séquence de chemins existants :

```json
{
  "cable_segment_id": "CBL-SDI-DT01-L1-001",
  "path_sequence": ["CDC-DT01-N00-01", "CDC-DT01-N00-02", "DERIV-SP-00-101"],
  "estimated_length_m": 24
}
```

#### 3. Types de câbles

| Réseau | Type de câble par défaut | Source |
|---|---|---|
| SDI | CR1 1p9/10 blindé | Règle générale SSI (CCTP absent) |
| SMSI | CR1 1p9/10 | Règle générale SSI (CCTP absent) |
| Extinction | CR1 1p9/10 | Règle générale SSI (CCTP absent) |

**Warning** : En l'absence de CCTP, ces types de câbles sont des valeurs par défaut à valider.

---

### Documents absents — impact sur les propositions

| Document | Impact |
|---|---|
| `cctp.pdf` | Types de câbles par défaut, contraintes de séparation par défaut |
| `ccfssi.pdf` | Pas d'exigences fonctionnelles spécifiques disponibles |
| Inventaire chemins de câbles | Bloquant — impossible de router |
| Position ECS/CMSI | Bloquant — impossible de définir les origines des boucles |

---

### Format de données attendu pour les chemins de câbles

Le script Dynamo d'extraction des chemins de câbles devra produire un JSON au format suivant :

```json
{
  "cable_trays": [
    {
      "id": "CDC-DT01-N00-01",
      "type": "Cable Tray",
      "level": "00",
      "building": "DT01",
      "start_point": {"x": 0.0, "y": 0.0, "z": 3.2},
      "end_point": {"x": 12.5, "y": 0.0, "z": 3.2},
      "length_m": 12.5,
      "width_mm": 300,
      "usage": "courants_faibles",
      "connected_to": ["CDC-DT01-N00-02", "CDC-DT01-N00-07"],
      "estimated_fill_ratio": 0.25
    }
  ],
  "technical_rooms": [
    {
      "space_id": "SP-00-001",
      "name": "Local ECS DT01",
      "building": "DT01",
      "level": "00",
      "contains": ["ECS", "CMSI"]
    }
  ]
}
```

---

### Sortie JSON

```json
{
  "agent": "Agent 6 - Câblage",
  "status": "blocked",
  "blocking_reason": "Aucune sortie validée des Agents 3 et 5 disponible, inventaire des chemins de câbles et position des locaux techniques non fournis",
  "required_inputs": [
    "Agent 5 placement_specifications[] avec ready_for_next_agent: true",
    "Agent 3 zones[] et space_zone_mapping avec ready_for_next_agent: true",
    "Inventaire des chemins de câbles existants (export Dynamo)",
    "Position des locaux techniques ECS/CMSI"
  ],
  "topology_scenarios": [],
  "selected_scenario": null,
  "networks": [],
  "cable_inventory": {
    "total_cables": 0,
    "total_length_m": 0,
    "by_type": {}
  },
  "path_utilization": {},
  "warnings": [
    "Sortie Agent 5 bloquée (dépend des Agents 3 et 4) — impossible de câbler sans équipements à raccorder.",
    "Sortie Agent 3 bloquée (dépend de l'Agent 2) — impossible d'organiser les boucles par zone.",
    "Inventaire des chemins de câbles non fourni — impossible de router sans infrastructure existante.",
    "Position des locaux techniques ECS/CMSI non fournie — impossible de définir les origines des boucles.",
    "CCTP absent — les types de câbles seront des valeurs par défaut (CR1) marquées 'à valider'."
  ],
  "qa_report": {
    "total_equipment_wired": 0,
    "unwired_equipment_count": "N/A",
    "loops_within_constructor_limits": "N/A",
    "paths_over_capacity": "N/A",
    "ready_for_next_agent": false
  }
}
```