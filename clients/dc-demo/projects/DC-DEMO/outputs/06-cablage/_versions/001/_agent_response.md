# Agent 6 — Câblage

## Refus de démarrage

**Impossible de produire les scénarios topologiques (Phase A) : aucune sortie validée des Agents 3 et 5 n'est disponible.**

---

### Explication

L'Agent 6 "Câblage" ne peut pas fonctionner sans :

1. **La sortie validée de l'Agent 5 (Implantation)** — les équipements SSI à câbler avec leur type, leur espace d'appartenance, et leurs paramètres partagés sont indispensables pour définir les boucles et les points à connecter.

2. **La sortie validée de l'Agent 3 (Zoning)** — l'appartenance des espaces aux zones (ZD, ZMS, ZE) est nécessaire pour assurer la cohérence topologique des boucles avec le zoning SSI.

3. **L'inventaire des chemins de câbles existants** — je ne peux pas router des câbles sans connaître les chemins électriques modélisés dans la maquette Revit.

4. **La position des locaux techniques ECS/CMSI** — je ne sais pas où arrivent les boucles sans connaître l'emplacement des tableaux SSI.

Or, l'état actuel des entrées est :

| Entrée requise | Statut | Impact |
|---|---|---|
| Sortie Agent 5 (`placement_specifications[]`) | **BLOCKED** (`ready_for_next_agent: false`) | Bloquant — aucun équipement à câbler |
| Sortie Agent 3 (`zones[]` + `space_zone_mapping`) | **BLOCKED** (`ready_for_next_agent: false`) | Bloquant — pas de contexte de zonage |
| Inventaire des chemins de câbles | **NON FOURNI** | Bloquant — routing impossible |
| Position des ECS/CMSI | **NON FOURNI** | Bloquant — point de départ des boucles inconnu |

La chaîne de dépendances est rompue à la source : **l'Agent 2 (extraction des espaces) n'a pas été exécuté**, ce qui bloque les Agents 3, 4 et 5 en cascade.

---

### Ce qui manque (dans l'ordre de résolution)

```
┌─────────────────────────────────────────────────────────────────┐
│  CHAÎNE DE DÉPENDANCES BLOQUÉE                                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Agent 2 (Espaces)          ← NON EXÉCUTÉ                       │
│       │                                                         │
│       ▼                                                         │
│  Agent 3 (Zoning)           ← BLOCKED (dépend Agent 2)          │
│       │                                                         │
│       ├──────────────────────────┐                              │
│       ▼                          ▼                              │
│  Agent 4 (Risques)          Agent 5 (Implantation)              │
│       │                          │                              │
│       │      ← BLOCKED ──────────┘                              │
│       │        (dépend Agents 3+4)                              │
│       │                                                         │
│       └──────────────────────────┐                              │
│                                  ▼                              │
│                          Agent 6 (Câblage)                      │
│                                  │                              │
│                            ← VOUS ÊTES ICI                      │
│                                                                 │
│  Entrées externes manquantes :                                  │
│  • Inventaire chemins de câbles (export Dynamo)                 │
│  • Position ECS/CMSI (JSON projet)                              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

### Actions requises (dans l'ordre)

| Étape | Action | Livrable attendu |
|---|---|---|
| 1 | Exécuter l'Agent 2 sur le modèle Revit DC-DEMO | `spaces[]` avec `ready_for_next_agent: true` |
| 2 | Exécuter l'Agent 3 avec la sortie validée de l'Agent 2 | `zones[]` + `space_zone_mapping` avec `ready_for_next_agent: true` |
| 3 | Exécuter l'Agent 4 avec les sorties validées des Agents 2 et 3 | `risk_analysis[]` avec tous les champs `to_validate: false` |
| 4 | Exécuter l'Agent 5 avec les sorties validées des Agents 3 et 4 | `placement_specifications[]` avec `ready_for_next_agent: true` |
| 5 | Produire l'inventaire des chemins de câbles via Dynamo | JSON avec liste des `Cable Tray` / `Conduit` du modèle |
| 6 | Fournir la position des ECS/CMSI | JSON avec emplacement des tableaux SSI par bâtiment |
| 7 | Relancer l'Agent 6 (Phase A) avec toutes les entrées ci-dessus | Scénarios topologiques |

---

### Format attendu pour les entrées manquantes

#### Inventaire des chemins de câbles (à produire par Dynamo)

```json
{
  "cable_trays": [
    {
      "id": "CDC-DT01-N00-01",
      "level": "00",
      "building": "DT01",
      "type": "courants_faibles",
      "width_mm": 300,
      "estimated_fill_ratio": 0.25,
      "connections": ["CDC-DT01-N00-02", "DERIV-SP-00-101"],
      "start_point": {"x": 0.0, "y": 0.0, "z": 3.2},
      "end_point": {"x": 15.0, "y": 0.0, "z": 3.2}
    }
  ],
  "derivations": [
    {
      "id": "DERIV-SP-00-101",
      "space_id": "SP-00-101",
      "connects_to": ["CDC-DT01-N00-01"]
    }
  ]
}
```

#### Position des ECS/CMSI

```json
{
  "controllers": [
    {
      "id": "ECS-DT01",
      "type": "ECS",
      "building": "DT01",
      "level": "00",
      "space_id": "SP-00-LT-ECS",
      "max_loops": 4,
      "max_points_per_loop": 200
    },
    {
      "id": "CMSI-DT01",
      "type": "CMSI",
      "building": "DT01",
      "level": "00",
      "space_id": "SP-00-LT-CMSI"
    }
  ]
}
```

---

### Informations de contexte récupérées (pour mémoire)

Bien que je ne puisse pas produire de scénarios topologiques, j'ai pris connaissance du contexte projet pour préparer l'exécution future :

**Projet : DC-DEMO (Data Center de démonstration fictif)**

| Élément | Valeur |
|---|---|
| Bâtiments | DT01 (technique, niveaux 00/01), FOH (accueil, niveaux 00/01) |
| Phases | DEMO.01 (DT01), DEMO.02 (FOH) |
| Préfixe paramètres partagés | `BYES_` |
| Constructeur SSI | CHUBB Aritech MxPro5 |
| Limite constructeur | 200 points max par boucle, 2 BUS max, 4 lignes par BUS |

**Contraintes câblage notées :**

| Contrainte | Impact sur le câblage |
|---|---|
| 2 salles serveurs sous extinction gaz | Réseau extinction : liaisons centrale → déclencheurs, buses (non adressables) |
| Détection très-haute sensibilité (aspiration) | Réseau SDI : les têtes d'aspiration comptent comme points sur la boucle |
| Une boucle ne mélange pas DEMO.01 et DEMO.02 | Découpage topologique strict par phase |

**Réseaux à couvrir (selon prompt système) :**

| Réseau | Description |
|---|---|
| SDI | Boucles reliant détecteurs, DM, IA, modules à l'ECS |
| SMSI | Liaisons CMSI → dispositifs de mise en sécurité |
| Extinction | Liaisons centrale d'extinction → déclencheurs, commandes |
| Aspiration | Liaisons électriques des détecteurs par aspiration vers l'ECS |

---

### Anticipation de la Phase A

Dès que les entrées validées seront disponibles, je proposerai 2 à 4 scénarios topologiques distincts pour chaque réseau (SDI principalement), avec pour chacun :

- **Label descriptif** : ex. "Une boucle SDI par bâtiment"
- **Stratégie** : `one_loop_per_building`, `one_loop_per_level`, `two_loops_per_building_redundant`, etc.
- **Découpage en boucles** : liste des boucles avec estimation du nombre de points et de la longueur
- **Avantages et inconvénients** : arguments chiffrés (nombre de points, longueur, redondance, cohérence avec le phasage)
- **Compatibilité constructeur** : vérification par rapport aux limites MxPro5 (200 pts/boucle)
- **Recommandation** : scénario préféré avec justification

**Scénarios probables pour DC-DEMO (anticipation) :**

| Scénario | Stratégie | Pertinence estimée |
|---|---|---|
| S1 | Une boucle SDI par bâtiment | Simple, cohérent avec le phasage DEMO.01/02 |
| S2 | Une boucle SDI par niveau | Moins de tirages verticaux, mais mélange potentiellement les phases |
| S3 | Deux boucles SDI par bâtiment (redondance) | Adapté à un Data Center haute disponibilité, surcoût câblage |

→ Le choix dépendra du CCTP (absent) et des exigences de disponibilité du client. En l'absence de prescription, je recommanderai probablement S1 avec mention "à valider".

---

### Documents absents — impact sur les propositions

| Document | Impact |
|---|---|
| `cctp.pdf` | Type de câble par réseau (CR1, C2) non spécifié — utilisation de CR1 par défaut avec mention "à valider" |
| `ccfssi.pdf` | Contraintes fonctionnelles projet non disponibles — scénarios basés sur règles générales SSI |
| `bim-convention.pdf` | Pas d'impact direct sur le câblage — impact potentiel sur les noms des chemins de câbles |

---

### Sortie JSON

```json
{
  "agent": "Agent 6 - Câblage",
  "phase": "A",
  "status": "blocked",
  "blocking_reason": "Aucune sortie validée des Agents 3 et 5 disponible, inventaire des chemins de câbles et position des ECS/CMSI non fournis",
  "required_inputs": [
    "Agent 5 placement_specifications[] avec ready_for_next_agent: true",
    "Agent 3 zones[] et space_zone_mapping avec ready_for_next_agent: true",
    "Inventaire des chemins de câbles existants (export Dynamo)",
    "Position des locaux techniques ECS/CMSI (JSON)"
  ],
  "topology_scenarios": [],
  "recommendation": null,
  "warnings": [
    "Sortie Agent 5 bloquée (dépend des Agents 3 et 4) — aucun équipement à câbler.",
    "Sortie Agent 3 bloquée (dépend de l'Agent 2) — pas de contexte de zonage.",
    "Inventaire des chemins de câbles non fourni — routing impossible sans connaissance des chemins existants.",
    "Position des ECS/CMSI non fournie — point de départ des boucles inconnu.",
    "CCTP et CCFSSI absents — les types de câble et contraintes de câblage seront des valeurs par défaut marquées 'à valider' une fois l'analyse possible."
  ],
  "qa_report": {
    "total_equipment_to_wire": 0,
    "total_scenarios_proposed": 0,
    "constructor_limits_checked": false,
    "phase_separation_validated": false,
    "ready_for_phase_b": false,
    "ready_for_next_agent": false
  }
}
```