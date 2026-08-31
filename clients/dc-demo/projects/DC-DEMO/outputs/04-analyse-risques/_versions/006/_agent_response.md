# Agent 4 — Analyse de risques

## Refus de démarrage

**Impossible de produire l'analyse de risques : aucune sortie validée des Agents 2 et 3 n'est disponible.**

---

### Explication

L'Agent 4 "Analyse de risques" ne peut pas fonctionner sans :
1. **La liste des espaces validée par l'Agent 2** — les données factuelles de chaque local (nom, numéro, niveau, surface, volume, hauteur, type de plafond) sont indispensables pour caractériser le risque et proposer une stratégie de détection.
2. **Le zoning validé par l'Agent 3** — l'appartenance de chaque espace aux zones (ZD, ZMS, ZE) est nécessaire pour compléter les fiches d'analyse et assurer la cohérence avec les équipements d'extinction.

Or :
- **Agent 2** : aucune sortie trouvée
- **Agent 3** : statut `blocked` avec `ready_for_next_agent: false`

Sans ces données, il n'y a rien à analyser.

---

### Ce qui manque

| Donnée requise | Source | Statut | Impact |
|---|---|---|---|
| Liste des espaces avec caractéristiques physiques | Agent 2 | **ABSENT** | Bloquant |
| Zoning SSI (ZD, ZMS, ZE) et rattachement des espaces | Agent 3 | **ABSENT** (blocked) | Bloquant |
| CCTP applicable | Dossier projet | **ABSENT** | Non bloquant — propositions marquées "à valider" |
| CCFSSI applicable | Dossier projet | **ABSENT** | Non bloquant — propositions marquées "à valider" |

---

### Actions requises

1. **Exécuter l'Agent 2** sur le modèle Revit du projet DC-DEMO pour extraire la liste des espaces avec leurs caractéristiques physiques.
2. **Valider la sortie de l'Agent 2** (le projeteur confirme `ready_for_next_agent: true`).
3. **Exécuter l'Agent 3** avec la sortie validée de l'Agent 2 pour créer le zoning.
4. **Valider la sortie de l'Agent 3** (le projeteur confirme `ready_for_next_agent: true`).
5. **Relancer l'Agent 4** avec les sorties validées des Agents 2 et 3 en entrée.

---

### Informations de contexte récupérées (pour mémoire)

Bien que je ne puisse pas produire d'analyse de risques, j'ai pris connaissance du contexte projet pour préparer l'exécution future :

**Projet : DC-DEMO (Data Center de démonstration fictif)**

| Élément | Valeur |
|---|---|
| Bâtiments | DT01 (technique, niveaux 00/01), FOH (accueil, niveaux 00/01) |
| Phases | DEMO.01 (DT01), DEMO.02 (FOH) |
| Préfixe paramètres partagés | `BYES_` |
| Constructeur SSI | CHUBB Aritech MxPro5 |

**Contraintes notées pour l'analyse de risques :**

| Contrainte | Impact sur l'analyse |
|---|---|
| 2 salles serveurs sous extinction gaz | Ces espaces seront en Zone d'Extinction (ZE) — la fiche mentionnera l'équipement d'extinction dans `complementary_equipment` |
| Détection très-haute sensibilité dans les salles serveurs | Proposition de détection par aspiration (VESDA ou équivalent) pour ces locaux |
| Une boucle de câblage ne mélange pas DEMO.01 et DEMO.02 | Contrainte pour l'Agent 6 (adressage), pas directement pour l'analyse de risques |

**Règles de complétion des espaces (issues de project.md) :**

Ces règles permettront à l'Agent 2 de compléter les données physiques, qui seront ensuite reprises sans modification dans mes fiches :

| Mot-clé | Hauteur utile | Type de plafond |
|---|---|---|
| Salle serveurs | hauteur brute − 0.60 m | Faux-plafond technique |
| Bureau, Accueil | 2.50 m | Faux-plafond acoustique |
| Local | hauteur brute | Dalle brute |
| Circulation | hauteur brute − 0.30 m | Faux-plafond acoustique |

**Documents absents :**
- `cctp.pdf` — toutes les propositions techniques seront marquées `to_validate: true` avec la mention "en l'absence de prescription projet"
- `ccfssi.pdf` — idem
- `bim-convention.pdf` — pas d'impact direct sur l'analyse de risques

---

### Anticipation du traitement

Dès que les sorties validées seront disponibles, je produirai pour chaque espace :

1. **Données factuelles** (importées de l'Agent 2, non modifiées) : nom, numéro, niveau, surface, volume, hauteur, type de plafond, zones d'appartenance
2. **Caractérisation du risque** (proposée, à valider) : type de local, activité, type de risque, type de surveillance
3. **Proposition technique** (proposée, à valider) : type de détecteur, technologie, quantité théorique avec hypothèses de calcul explicites
4. **Références applicables** : marquées "à identifier" en l'absence de CCTP/CCFSSI
5. **Justification** : raisonnement explicite sans table de correspondance en dur

Les fiches des salles serveurs recevront probablement une proposition de détection par aspiration très-haute sensibilité avec échantillonnage sous faux-plafond et en reprise CTA, compte tenu du contexte Data Center (air conditionné à fort débit, risque de dilution des fumées).

---

```json
{
  "agent": "Agent 4 - Analyse de risques",
  "status": "blocked",
  "blocking_reason": "Aucune sortie validée des Agents 2 et 3 disponible",
  "required_inputs": [
    "Agent 2 spaces[] avec ready_for_next_agent: true",
    "Agent 3 zones[] et space_zone_mapping avec ready_for_next_agent: true"
  ],
  "risk_analysis": [],
  "warnings": [
    "Sortie Agent 2 absente — impossible de produire l'analyse de risques sans liste d'espaces validée.",
    "Sortie Agent 3 bloquée (dépend de l'Agent 2) — impossible d'associer les espaces aux zones.",
    "CCTP et CCFSSI absents — les propositions seront marquées 'à valider en l'absence de prescription projet' une fois l'analyse possible."
  ],
  "qa_report": {
    "total_spaces_analyzed": 0,
    "spaces_with_high_confidence": 0,
    "spaces_requiring_projeteur_input": 0,
    "spaces_missing_data": 0,
    "ready_for_next_agent": false
  }
}
```