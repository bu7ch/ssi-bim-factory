# Agent 10 — Calculs

## Refus de démarrage

**Impossible de produire les calculs d'ingénierie SSI : aucune sortie validée des Agents 5, 6 et 7 n'est disponible.**

---

## Explication

L'Agent 10 "Calculs" ne peut pas fonctionner sans :

1. **La sortie validée de l'Agent 5** — la liste des équipements SSI avec leur type, quantité et paramètres est indispensable pour le bilan de puissance SMSI.
2. **La sortie validée de l'Agent 6** — la topologie de câblage (boucles, longueurs estimées) est nécessaire pour valider les chutes de tension et dimensionner correctement l'AES.
3. **La sortie validée de l'Agent 7** — les adresses et paramètres partagés confirment l'organisation finale des réseaux.
4. **Le statut `ready_for_next_agent: true`** sur chacune de ces sorties.

Or, les trois agents amont ont retourné :

| Agent | Status | ready_for_next_agent | blocking_reason |
|---|---|---|---|
| Agent 5 | `blocked` | `false` | Aucune sortie validée des Agents 3 et 4 disponible |
| Agent 6 | `blocked` | `false` | Aucune sortie validée des Agents 3 et 5 disponible, inventaire des chemins de câbles et position des locaux techniques non fournis |
| Agent 7 | `blocked` | `false` | Aucune sortie validée de l'Agent 6 disponible |

La chaîne de dépendances est rompue à la source : **l'Agent 2 (extraction des espaces) n'a pas été exécuté**, ce qui bloque toute la cascade.

---

## Ce qui manque

| Donnée requise | Source | Statut | Impact |
|---|---|---|---|
| Spécifications de placement validées (`placement_specifications[]` avec `ready_for_next_agent: true`) | Agent 5 | **ABSENT** (blocked) | Bloquant — pas d'équipements à comptabiliser dans le bilan de puissance |
| Topologie de câblage validée (`networks[]` avec `points_sequence` et longueurs) | Agent 6 | **ABSENT** (blocked) | Bloquant — pas de données pour valider les chutes de tension ni organiser les exports ASPIRE |
| Adressage validé (`addressing[]` avec `ready_for_next_agent: true`) | Agent 7 | **ABSENT** (blocked) | Bloquant — confirmation de l'organisation des boucles |
| Fiches techniques constructeur | Projeteur | ⚠️ **PARTIELLEMENT FOURNI** | Voir analyse ci-dessous |
| Autonomie AES cible | CCTP / Projeteur | **NON DÉFINIE** | Bloquant — 12h ou 24h ? |
| Format d'export ASPIRE cible | Projeteur | **NON DÉFINI** | Non bloquant mais nécessaire pour les exports |

---

## Analyse des fiches techniques fournies

Le fichier `consommations-demo.md` mentionné n'a pas été fourni dans les documents d'entrée. Je n'ai reçu que :

- `constructor-rules.md` : règles d'adressage (format, limites) mais **aucune consommation électrique**
- `project.md` : contexte projet (bâtiments, phases) mais **aucune consommation**

**Warning bloquant** : Sans les consommations unitaires (courant de veille, courant d'alarme) par type d'équipement, le bilan de puissance ne peut pas être établi. L'agent ne fabrique jamais de valeurs "typiques".

---

## Actions requises (dans l'ordre)

```
┌─────────────────────────────────────────────────────────────────┐
│  1. Résoudre les blocages de la chaîne amont                    │
│     → Exécuter les Agents 2, 3, 4, 5, 6, 7 dans l'ordre         │
│     → Valider chaque sortie (ready_for_next_agent: true)        │
├─────────────────────────────────────────────────────────────────┤
│  2. Fournir les fiches techniques constructeur                  │
│     → Fichier consommations-demo.md ou équivalent               │
│     → Contenu attendu : courant veille et alarme par référence  │
├─────────────────────────────────────────────────────────────────┤
│  3. Définir l'autonomie AES cible                               │
│     → 12h veille + 5 min alarme (NF S 61-940 standard)          │
│     → OU 24h + 5 min (Data Center critique — à confirmer)       │
├─────────────────────────────────────────────────────────────────┤
│  4. Définir le format ASPIRE cible (si détection par aspiration)│
│     → ASPIRE 2 ou ASPIRE 3 ?                                    │
├─────────────────────────────────────────────────────────────────┤
│  5. Relancer l'Agent 10 avec :                                  │
│     - Sorties validées Agents 5, 6, 7                           │
│     - Fiches techniques complètes                               │
│     - Autonomie AES définie                                     │
│     - Format ASPIRE cible                                       │
└─────────────────────────────────────────────────────────────────┘
```

---

## Informations de contexte récupérées (pour mémoire)

Bien que je ne puisse pas produire de calculs, j'ai pris connaissance du contexte projet pour préparer l'exécution future :

**Projet : DC-DEMO (Data Center de démonstration fictif)**

| Élément | Valeur |
|---|---|
| Bâtiments | DT01 (technique, niveaux 00/01), FOH (accueil, niveaux 00/01) |
| Phases | DEMO.01 (DT01), DEMO.02 (FOH) |
| Préfixe paramètres partagés | `BYES_` |
| Constructeur SSI | CHUBB Aritech MxPro5 |
| Tension nominale attendue | 24 V (standard SSI — à confirmer) |

**Contraintes notées pour les calculs :**

| Contrainte | Impact sur les calculs |
|---|---|
| 2 salles serveurs sous extinction gaz | Dimensionnement des réseaux d'aspiration via ASPIRE |
| Détection très-haute sensibilité | Réseaux d'aspiration VESDA ou équivalent — consommation significative |
| Data Center (disponibilité critique) | Possible exigence 24h d'autonomie au lieu de 12h |

---

## Anticipation du traitement — Passe 1

Dès que les entrées validées seront disponibles, je produirai la spécification complète des calculs selon le schéma défini. Voici ce qui est prévu :

### 1. Bilan de puissance SMSI

**Méthode prévue :**
- Filtrer les équipements SMSI depuis l'Agent 5 (détecteurs, DM, IA, modules, réseaux d'aspiration)
- Pour chaque type, récupérer la consommation unitaire dans les fiches techniques
- Structurer l'inventaire avec quantité × consommation
- Appliquer le coefficient de sécurité (1,25 par défaut — à confirmer CCTP)
- Déléguer l'exécution arithmétique au script aval

**Formules prévues :**
```
I_veille_total = Σ (quantité_i × I_veille_unitaire_i) × coefficient_sécurité
I_alarme_total = Σ (quantité_i × I_alarme_unitaire_i) × coefficient_sécurité
```

### 2. Dimensionnement AES

**Méthode prévue :**
- Prendre les totaux du bilan de puissance (après calcul aval)
- Appliquer les exigences d'autonomie (à définir)
- Appliquer le coefficient de vieillissement batterie (1,25 sur 4 ans)

**Formule prévue :**
```
Capacité_Ah = ((I_veille × T_veille) + (I_alarme × T_alarme)) × K_vieillissement
```

**Références normatives :**
- NF S 61-940 (AES)
- NF EN 54-4 (alimentations SDI)

### 3. Exports ASPIRE

**Méthode prévue :**
- Pour chaque réseau d'aspiration identifié par l'Agent 5
- Rassembler : modèle détecteur, environnement (température, vitesse d'air), topologie
- Produire un fichier JSON conforme au schéma ASPIRE

**Point d'attention :** Le fichier `project.md` mentionne 2 salles serveurs sous extinction gaz avec détection très-haute sensibilité. Ces espaces auront probablement des réseaux d'aspiration à dimensionner.

---

## Format de fiches techniques attendu

Pour permettre l'exécution du bilan de puissance, les fiches techniques doivent fournir :

```json
{
  "constructor_datasheets": [
    {
      "reference": "CHUBB-DET-OPTIQUE-01",
      "equipment_type": "smoke_detector_optical",
      "standby_current_ma": 0.2,
      "alarm_current_ma": 2.5,
      "source": "Fiche technique CHUBB v3.2 p.4"
    },
    {
      "reference": "CHUBB-DM-ADR-01",
      "equipment_type": "manual_call_point",
      "standby_current_ma": 0.15,
      "alarm_current_ma": 2.0,
      "source": "Fiche technique CHUBB v3.2 p.6"
    },
    {
      "reference": "VESDA-VEP-A10",
      "equipment_type": "aspiration_network",
      "standby_current_ma": 480,
      "alarm_current_ma": 650,
      "source": "Fiche technique VESDA VEP-A10 rev 2024"
    }
  ]
}
```

**Note importante :** Chaque consommation doit porter sa source (document, version, page). Aucune valeur sans traçabilité.

---

## Documents absents — impact sur les calculs

| Document | Impact |
|---|---|
| `cctp.pdf` | Coefficient de sécurité par défaut (1,25), autonomie AES par défaut (12h), à valider si différent |
| `ccfssi.pdf` | Pas d'exigences fonctionnelles spécifiques disponibles |
| `consommations-demo.md` | **Bloquant** — impossible de calculer sans consommations unitaires |
| Sorties Agents 5/6/7 | **Bloquant** — impossible de calculer sans inventaire des équipements |

---

## Sortie JSON (Passe 1 — état bloqué)

```json
{
  "agent": "Agent 10 - Calculs",
  "status": "blocked",
  "blocking_reason": "Aucune sortie validée des Agents 5, 6 et 7 disponible. Fiches techniques constructeur (consommations-demo.md) non fournies. Autonomie AES cible non définie.",
  "required_inputs": [
    "Agent 5 placement_specifications[] avec ready_for_next_agent: true",
    "Agent 6 networks[] avec topologie et longueurs, ready_for_next_agent: true",
    "Agent 7 addressing[] avec ready_for_next_agent: true",
    "Fiches techniques constructeur avec consommations (standby_current_ma, alarm_current_ma) par référence produit",
    "Autonomie AES cible (12h ou 24h veille + 5 min alarme)",
    "Format d'export ASPIRE cible (ASPIRE 2 ou ASPIRE 3)"
  ],
  "power_balance_smsi": {
    "scope": "project_DC-DEMO",
    "status": "not_started",
    "calculation_method": {
      "formula_standby_ma": "SUM(quantity_i * standby_current_ma_i) for all SMSI equipment",
      "formula_alarm_ma": "SUM(quantity_i * alarm_current_ma_i) for all SMSI equipment",
      "reference_standards": ["NF S 61-940 (AES)", "NF EN 54-4 (alimentations SDI)"],
      "safety_coefficient": 1.25,
      "safety_coefficient_source": "règle projet par défaut — CCTP absent, à valider"
    },
    "equipment_inventory": [],
    "totals": {
      "total_standby_ma_raw": null,
      "total_alarm_ma_raw": null,
      "total_standby_ma_with_safety": null,
      "total_alarm_ma_with_safety": null
    },
    "downstream_script_contract": {
      "input": "equipment_inventory[]",
      "expected_output": "totals[] with computed values",
      "validation": "sum of subtotals must equal totals; safety coefficient applied consistently"
    }
  },
  "aes_dimensioning": {
    "status": "not_started",
    "requirements": {
      "autonomy_standby_hours": null,
      "autonomy_standby_hours_source": "NON DÉFINI — à fournir (12h standard NF S 61-940 ou 24h Data Center critique ?)",
      "autonomy_alarm_minutes": 5,
      "autonomy_alarm_minutes_source": "NF S 61-940",
      "nominal_voltage_v": 24
    },
    "calculation_method": {
      "formula_battery_capacity_ah": "((I_standby × T_standby) + (I_alarm × T_alarm)) × safety_coefficient",
      "reference_standards": ["NF S 61-940"],
      "additional_considerations": [
        "Vieillissement batterie sur 4 ans (coefficient 1.25)",
        "Température ambiante de fonctionnement (à vérifier local AES)",
        "Chute de tension max en bout de boucle (à vérifier avec Agent 6 - longueurs)"
      ]
    },
    "computation": {
      "battery_capacity_ah_required": null,
      "battery_capacity_ah_selected": null,
      "aes_model_recommended": null
    },
    "downstream_script_contract": {
      "input": "requirements + totals from power_balance_smsi + constructor_aes_catalog",
      "expected_output": "battery capacity + AES model reference"
    }
  },
  "aspire_exports": [],
  "technical_notes": {
    "note_power_balance": {
      "title": "Note de bilan de puissance SMSI - Projet DC-DEMO",
      "status": "not_started",
      "content_markdown": null
    },
    "note_aes": {
      "title": "Note de dimensionnement AES - Projet DC-DEMO",
      "status": "not_started",
      "content_markdown": null
    },
    "note_aspiration": {
      "title": "Note de dimensionnement des réseaux d'aspiration - Projet DC-DEMO",
      "status": "not_started",
      "content_markdown": null
    }
  },
  "warnings": [
    "BLOQUANT : Sortie Agent 5 bloquée (status: blocked, ready_for_next_agent: false) — aucun équipement disponible pour le bilan de puissance.",
    "BLOQUANT : Sortie Agent 6 bloquée (status: blocked, ready_for_next_agent: false) — aucune topologie de câblage disponible.",
    "BLOQUANT : Sortie Agent 7 bloquée (status: blocked, ready_for_next_agent: false) — aucun adressage disponible.",
    "BLOQUANT : Fiches techniques constructeur (consommations-demo.md) non fournies — impossible d'établir les consommations unitaires.",
    "BLOQUANT : Autonomie AES cible non définie — 12h (standard) ou 24h (Data Center critique) ?",
    "NON BLOQUANT : Format ASPIRE cible non confirmé — ASPIRE 3 sera supposé par défaut.",
    "NON BLOQUANT : CCTP absent — coefficient de sécurité 1,25 appliqué par défaut, à valider.",
    "INFORMATION : Les valeurs constructeur de constructor-rules.md sont marquées comme 'démonstration' — à valider avec documentation officielle sur projet réel."
  ],
  "qa_report": {
    "equipment_types_covered": 0,
    "equipment_total_from_agent5": 0,
    "equipment_total_in_balance": 0,
    "cross_check_with_agent5": "N/A",
    "constructor_datasheets_referenced": 0,
    "missing_datasheets": ["consommations-demo.md non fourni"],
    "downstream_script_pending": false,
    "ready_for_next_agent": false
  }
}
```

---

## Résumé

**État : BLOQUÉ**

L'Agent 10 ne peut pas démarrer la passe 1 de spécification des calculs. La chaîne de dépendances est rompue :

```
Agent 2 (absent) → Agent 3 (blocked) → Agent 4 (blocked) → Agent 5 (blocked) → Agent 6 (blocked) → Agent 7 (blocked) → Agent 10 (blocked)
```

**Pour débloquer :**
1. Exécuter la chaîne complète des agents amont (2 → 7) avec validation à chaque étape
2. Fournir les fiches techniques constructeur avec consommations électriques
3. Définir l'autonomie AES cible (12h ou 24h)
4. Optionnel : confirmer le format ASPIRE cible

Une fois ces éléments disponibles, l'Agent 10 produira la spécification complète des calculs (passe 1), puis les notes techniques finales après retour du script aval (passe 2).