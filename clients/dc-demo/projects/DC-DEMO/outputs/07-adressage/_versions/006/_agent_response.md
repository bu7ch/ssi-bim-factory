# Agent 7 — Adressage

## Refus de démarrage

**Impossible de produire l'adressage des équipements SSI : aucune sortie validée de l'Agent 6 n'est disponible.**

---

## Explication

L'Agent 7 "Adressage" ne peut pas fonctionner sans :

1. **La sortie validée de l'Agent 6** — la liste des équipements répartis par boucle avec leur ordre de parcours (`points_sequence`) est indispensable pour attribuer des adresses cohérentes.
2. **Le statut `ready_for_next_agent: true`** — confirme que la topologie de câblage a été validée par le projeteur.

Or, l'Agent 6 a retourné :
- **status** : `blocked`
- **ready_for_next_agent** : `false`
- **blocking_reason** : *"Aucune sortie validée des Agents 3 et 5 disponible, inventaire des chemins de câbles et position des locaux techniques non fournis"*

La chaîne de dépendances est rompue en amont. L'Agent 7 ne peut pas attribuer d'adresses à des équipements qui ne sont pas encore câblés et répartis en boucles.

---

## Ce qui manque

| Donnée requise | Source | Statut | Impact |
|---|---|---|---|
| Topologie de câblage validée (`networks[]` avec `points_sequence` par boucle et `ready_for_next_agent: true`) | Agent 6 | **ABSENT** (blocked) | Bloquant — pas de boucles ni d'équipements à adresser |
| Règles d'adressage constructeur | Projeteur / `constructor-rules.md` | ✅ **FOURNI** | Non bloquant — règles disponibles |
| Convention BIM (préfixe paramètres partagés) | `project.md` | ✅ **FOURNI** (`BYES_`) | Non bloquant |

---

## Règles constructeur comprises (préparation)

Bien que je ne puisse pas exécuter l'adressage, j'ai pris connaissance des règles constructeur fournies dans `constructor-rules.md` pour préparer l'exécution future :

```json
{
  "constructor_rules_understood": {
    "constructor": "CHUBB Aritech MxPro5",
    "address_format": "L{loop:02d}-{point:03d}",
    "max_points_per_loop": 200,
    "max_bus": 2,
    "max_lines_per_bus": 4,
    "reserved_ranges": [
      {
        "loop": "all",
        "from": 1,
        "to": 10,
        "reason": "modules système"
      }
    ],
    "increment": 1,
    "grouping_by_type": false,
    "specific_constraints": [
      "Les têtes d'aspiration sont traitées comme un point unique (à confirmer si le constructeur les compte différemment).",
      "Les buses d'extinction ne sont pas adressables (commandées par la centrale d'extinction, pas par la boucle SDI)."
    ],
    "notes": "Valeurs de démonstration — ne proviennent d'aucune documentation constructeur réelle."
  }
}
```

### Interprétation des règles

| Règle | Valeur | Application prévue |
|---|---|---|
| Format d'adresse | `L{loop:02d}-{point:03d}` | Ex. boucle 1, point 45 → `L01-045` |
| Max points/boucle | 200 | Vérification de charge avant adressage |
| Plage réservée | 1–10 sur toutes les boucles | Première adresse attribuable : `L01-011` |
| Incrément | 1 | Pas de saut entre adresses consécutives |
| Regroupement par type | Non imposé | Adressage dans l'ordre de parcours de la boucle (Agent 6) |

---

## Actions requises (dans l'ordre)

```
┌─────────────────────────────────────────────────────────────────┐
│  1. Résoudre les blocages de l'Agent 6                          │
│     → Exécuter les Agents 2, 3, 4, 5 dans l'ordre               │
│     → Fournir l'inventaire des chemins de câbles                │
│     → Fournir la position des locaux techniques ECS/CMSI        │
├─────────────────────────────────────────────────────────────────┤
│  2. Exécuter l'Agent 6 avec les entrées validées                │
│     → Choisir un scénario topologique (S1, S2 ou S3)            │
│     → Valider la sortie (ready_for_next_agent: true)            │
├─────────────────────────────────────────────────────────────────┤
│  3. Relancer l'Agent 7 avec :                                   │
│     - Sortie validée Agent 6 (networks[] avec points_sequence)  │
│     - Règles constructeur (déjà fournies dans constructor-rules)│
└─────────────────────────────────────────────────────────────────┘
```

---

## Anticipation du traitement

Dès que la sortie validée de l'Agent 6 sera disponible, je produirai l'adressage complet. Voici ce qui est prévu :

### Structure de sortie attendue

Pour chaque boucle définie par l'Agent 6, je produirai :

```json
{
  "loop_id": "SDI-DT01-L1",
  "network": "SDI",
  "total_points_addressed": null,
  "reserved_points_used": 10,
  "next_available_address": null,
  "points": [
    {
      "sequence": 1,
      "equipment_ref": "EQ-SP-00-xxx-type",
      "space_id": "SP-00-xxx",
      "equipment_type": "...",
      "address": "L01-011",
      "shared_parameters": {
        "BYES_Adresse": "L01-011",
        "BYES_Boucle": "SDI-DT01-L1",
        "BYES_BUS": "1",
        "BYES_Ligne": "1"
      },
      "notes": "Première adresse après plage réservée (1-10)."
    }
  ]
}
```

### Paramètres partagés Revit à écrire

| Paramètre | Format | Description |
|---|---|---|
| `BYES_Adresse` | `L{loop:02d}-{point:03d}` | Adresse unique de l'équipement |
| `BYES_Boucle` | `SDI-DT01-Lx` | Identifiant de la boucle |
| `BYES_BUS` | `1` ou `2` | Numéro du BUS (si applicable) |
| `BYES_Ligne` | `1` à `4` | Numéro de ligne sur le BUS (si applicable) |

### Contrôles qualité prévus

| Contrôle | Type | Critère |
|---|---|---|
| Unicité globale des adresses | Bloquant | Aucun doublon à l'échelle du projet |
| Respect des plages réservées | Bloquant | Aucune adresse entre 1 et 10 |
| Charge par boucle | Bloquant | ≤ 200 points par boucle |
| Format d'adresse | Bloquant | Conforme à `L{loop:02d}-{point:03d}` |
| Couverture | Bloquant | Chaque équipement adressable a une adresse |
| Paramètres partagés complets | Bloquant | Tous les champs renseignés |

---

## Avertissements préliminaires

| Sujet | Avertissement |
|---|---|
| Têtes d'aspiration | Comptées comme 1 point par défaut. Si le constructeur CHUBB Aritech MxPro5 les compte différemment (parfois 4 points de charge), la charge réelle des boucles sera sous-estimée. **À confirmer par le projeteur.** |
| Valeurs de démonstration | Les règles constructeur indiquent explicitement qu'elles ne proviennent d'aucune documentation réelle. Sur un projet réel, valider avec la fiche technique officielle. |
| Buses d'extinction | Non adressables selon les règles fournies — elles ne recevront pas d'adresse sur la boucle SDI. |

---

## Sortie JSON

```json
{
  "agent": "Agent 7 - Adressage",
  "status": "blocked",
  "blocking_reason": "Aucune sortie validée de l'Agent 6 disponible (status: blocked, ready_for_next_agent: false)",
  "required_inputs": [
    "Agent 6 networks[] avec points_sequence par boucle et ready_for_next_agent: true"
  ],
  "constructor_rules_understood": {
    "constructor": "CHUBB Aritech MxPro5",
    "address_format": "L{loop:02d}-{point:03d}",
    "max_points_per_loop": 200,
    "max_bus": 2,
    "max_lines_per_bus": 4,
    "reserved_ranges": [
      {
        "loop": "all",
        "from": 1,
        "to": 10,
        "reason": "modules système"
      }
    ],
    "increment": 1,
    "grouping_by_type": false,
    "specific_constraints": [
      "Les têtes d'aspiration sont traitées comme un point unique (à confirmer).",
      "Les buses d'extinction ne sont pas adressables."
    ],
    "notes": "Valeurs de démonstration — ne proviennent d'aucune documentation constructeur réelle."
  },
  "addressing": [],
  "warnings": [
    "Sortie Agent 6 bloquée — impossible d'adresser sans équipements répartis en boucles.",
    "Les têtes d'aspiration seront comptées comme 1 point. Si le constructeur les compte différemment, la charge réelle des boucles sera sous-estimée. À confirmer.",
    "Règles constructeur marquées comme 'valeurs de démonstration' — à valider avec documentation officielle sur projet réel."
  ],
  "qa_report": {
    "total_equipment_addressed": 0,
    "total_loops_processed": 0,
    "unaddressed_equipment_count": "N/A",
    "duplicate_addresses_detected": "N/A",
    "loops_within_limits": "N/A",
    "ready_for_next_agent": false
  }
}
```