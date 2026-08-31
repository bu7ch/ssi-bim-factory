# Agent 3 — Création du zoning

## Refus de démarrage

**Impossible de créer le zoning : aucune sortie validée de l'Agent 2 n'est disponible.**

---

### Explication

L'Agent 3 "Création du zoning" ne peut pas fonctionner sans la liste des espaces validée par l'Agent 2. Le zoning SSI (Zones de Détection, Zones de Mise en Sécurité, Zones d'Extinction) est une structure qui s'appuie sur les espaces du modèle — sans eux, il n'y a rien à zoner.

### Ce qui manque

| Donnée requise | Statut | Impact |
|---|---|---|
| Sortie validée Agent 2 (`spaces[]` avec `ready_for_next_agent: true`) | **ABSENT** | Bloquant |
| Liste des espaces avec niveau, bâtiment, catégorie, surface, volume | **ABSENT** | Bloquant |
| Marquage `gas_extinction_zone` pour identifier les locaux sous extinction | **ABSENT** | Bloquant pour ZE |

### Action requise

1. **Exécuter l'Agent 2** sur le modèle Revit du projet DC-DEMO pour extraire et valider la liste des espaces.
2. **Valider la sortie** de l'Agent 2 (le projeteur doit confirmer que `ready_for_next_agent: true`).
3. **Relancer l'Agent 3** avec la sortie validée en entrée.

---

### Informations de contexte récupérées (pour mémoire)

Bien que je ne puisse pas produire de zoning, j'ai bien pris connaissance du contexte projet :

- **Projet** : DC-DEMO (Data Center de démonstration fictif)
- **Bâtiments** : DT01 (technique, niveaux 00/01), FOH (accueil, niveaux 00/01)
- **Phases** : DEMO.01 (DT01), DEMO.02 (FOH)
- **Préfixe paramètres partagés** : `BYES_`
- **Contraintes notées** :
  - 2 salles serveurs sous extinction gaz
  - Détection très haute sensibilité dans les salles serveurs
  - Une boucle de câblage ne mélange pas DEMO.01 et DEMO.02
- **Documents absents** : `bim-convention.pdf`, `cctp.pdf`, `ccfssi.pdf` — les règles de zoning devront s'appuyer sur des valeurs par défaut et seront marquées "à valider"

Ces informations seront exploitées dès que la sortie de l'Agent 2 sera disponible.

---

```json
{
  "agent": "Agent 3 - Création du zoning",
  "status": "blocked",
  "blocking_reason": "Aucune sortie validée de l'Agent 2 disponible",
  "required_input": "Agent 2 spaces[] avec ready_for_next_agent: true",
  "zones": [],
  "space_zone_mapping": {},
  "warnings": [
    "Sortie Agent 2 absente — impossible de créer le zoning sans liste d'espaces validée.",
    "CCTP, CCFSSI et convention BIM absents — les règles de zoning seront des valeurs par défaut marquées 'à valider' une fois l'Agent 2 complété."
  ],
  "qa_report": {
    "total_zones": { "ZD": 0, "ZMS": 0, "ZE": 0, "ZDA": 0 },
    "spaces_without_zd": "N/A",
    "spaces_without_zms": "N/A",
    "ready_for_next_agent": false
  }
}
```