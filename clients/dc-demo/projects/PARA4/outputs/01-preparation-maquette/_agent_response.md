### 1. Résumé de l'analyse et blocages identifiés

En tant qu'**Agent 1 "Préparation de la maquette SSI"**, j'ai procédé à l'analyse des fichiers de cadrage du projet **PARA4 — Data center des Ulis**.

**Blocage majeur :** Les entrées minimales requises pour générer l'arborescence, les vues, les gabarits, les filtres et les feuilles de la maquette Revit sont **absentes ou non renseignées**. Conformément aux directives (sections 2 et 6), **aucune structure "prête à exécuter" ne peut être générée silencieusement** tant que ces éléments ne sont pas complétés.

#### Éléments manquants ou incomplets :
1. **Convention BIM (`bim-convention.md`) :** Absente. Le fichier `bim-convention.pdf` est présent au format binaire non extrait. Sans la version Markdown exploitable, il est impossible d'extraire la codification des fichiers (Volume Strategy), le code discipline SSI, les règles de nommage des vues/gabarits, ainsi que la table exacte des abréviations de niveaux (section 3bis).
2. **Liste des livrables (`deliverables-list.json`) :** Incomplète (contient uniquement des valeurs génériques `TODO`). Conformément à la règle du lot SSI, aucune feuille ne doit être créée par anticipation tant que la liste exacte n'est pas formalisée.
3. **Fiche projet (`project.md`) et Maquette architecturale :** Les champs *Type d'établissement*, *Phasage*, *Bâtiments* et la *Table des niveaux* sont marqués en `TODO`.
4. **Fiches constructeur & Règles (`constructor-rules.md`) :** Non renseignées (impactera les agents 7 et 10 ultérieurs).

#### Actions requises avant génération :
- Fournir la convention BIM extraite au format texte (`bim-convention.md`).
- Compléter la liste des livrables dans `deliverables-list.json`.
- Renseigner la liste des bâtiments et des niveaux de la maquette architecturale dans `project.md`.

---

### 2. Spécification JSON (État courant / Attente de validation)

```json
{
  "project_tree": [],
  "views": [],
  "view_templates": [],
  "filters": [],
  "sheets": [],
  "schedules": [],
  "warnings": [
    {
      "statement": "Convention BIM (bim-convention.md) manquante : impossibilité d'extraire le code discipline SSI, la Volume Strategy ISO 19650 et les conventions de nommage des vues et gabarits.",
      "impact": "Toute proposition de nom de vue ou de feuille sans cette convention risque de non-conformité BIM et de rejet lors de la publication."
    },
    {
      "statement": "Fichier deliverables-list.json non renseigné (seules des valeurs TODO sont présentes).",
      "impact": "Aucune feuille ni vue rattachée ne peut être générée tant que le périmètre précis des livrables n'est pas arrêté."
    },
    {
      "statement": "Absence des métadonnées architecturales (niveaux, codes bâtiments, phasage) dans project.md et absence d'export de la maquette architecturale.",
      "impact": "L'arborescence SSI par bâtiment et par niveau (§3) ne peut pas être déclinée."
    },
    {
      "statement": "Préfixe des paramètres partagés 'CHU_' retenu par défaut selon la fiche project.md.",
      "impact": "À faire valider explicitement par le BIM Manager. Toute modification ultérieure du préfixe nécessitera la réécriture de l'ensemble des filtres et nomenclatures."
    }
  ]
}
```