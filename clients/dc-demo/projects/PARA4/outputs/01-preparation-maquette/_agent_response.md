# Analyse des entrées pour le projet PARA4 — Data center des Ulis

## Résumé de la situation

J'ai reçu le contexte du projet PARA4, un Data Center situé aux Ulis. Après analyse des documents fournis, je constate que **la quasi-totalité des données métier nécessaires à la génération de la spécification JSON reste manquante ou en état "TODO"**.

Je ne peux pas produire de sortie exécutable tant que ces informations structurantes ne sont pas complétées.

---

## Inventaire des entrées

| Document | Statut | Éléments extraits |
|---|---|---|
| `project.md` | Présent mais incomplet | Préfixe paramètres partagés : `CHU_` ✓ — Tout le reste est `TODO` |
| `bim-convention.pdf` | Présent, non extrait | Format binaire — **extraction requise** pour obtenir les règles de nommage |
| `cctp.pdf` | Présent, non extrait | Format binaire — **extraction requise** pour la liste des équipements et thèmes |
| `ccfssi.pdf` | Présent, non extrait | Format binaire — **extraction requise** pour le zonage réglementaire |
| `constructor-rules.md` | Présent mais vide | Tous les champs sont `TODO` |
| `deliverables-list.json` | Présent mais vide | Structure de template uniquement, aucun livrable réel défini |
| Fiches techniques constructeur | Absentes | Aucune fiche disponible |

---

## Données manquantes bloquantes (Agent 1 ne peut pas démarrer)

### 1. Convention BIM (`bim-convention.pdf`)

Sans extraction de ce document, je ne dispose pas des éléments suivants :

- **Règle de nommage des fichiers** (Volume Strategy) — notamment le code originator/discipline pour le lot SSI
- **Règle de nommage des vues** pour insertion en feuilles (format `Etat_Discipline_Niveau_NumeroPlan_Echelle_NomDeLaVue` ou équivalent)
- **Table des niveaux** avec abréviations et altimétries
- **Règle de nommage des filtres et gabarits de vue**
- **Codes couleurs de fédération** pour les disciplines SSI (détection, extinction, désenfumage)

**Action requise :** Fournir une extraction textuelle de la convention BIM, ou renseigner manuellement les sections 3bis.1 à 3bis.6 du prompt système.

### 2. Liste des livrables (`deliverables-list.json`)

Le fichier ne contient que des templates `TODO`. Sans liste de livrables réelle, je ne peux pas :

- Créer l'arborescence des vues par thème et par niveau
- Déterminer les feuilles à générer
- Rattacher chaque vue à un livrable source (`source_deliverable`)

**Action requise :** Compléter le JSON avec les livrables effectivement attendus pour ce projet, ou fournir le tableur Excel source mentionné dans le fichier.

### 3. Fiche projet (`project.md`)

Seul le préfixe des paramètres partagés (`CHU_`) est renseigné. Manquent :

| Donnée | Impact |
|---|---|
| Type d'établissement | Impossible de déterminer la réglementation applicable |
| Liste des bâtiments | Impossible de structurer les vues par bâtiment |
| Phasage | Impossible de créer les filtres/vues par phase |
| Constructeur SSI | Impossible de définir les catégories d'équipements et paramètres techniques |

**Action requise :** Compléter les sections `TODO` de `project.md`.

### 4. CCTP et CCFSSI

Ces documents binaires non extraits contiennent vraisemblablement :

- La liste des équipements SSI du lot (détecteurs, DAD, CMSI, DAS, etc.)
- Le découpage en zones de détection et de mise en sécurité
- Les fonctions de mise en sécurité (compartimentage, désenfumage, etc.)

**Action requise :** Fournir une extraction textuelle ou un résumé structuré de ces documents.

---

## Données présentes (partiellement exploitables)

| Donnée | Valeur | Source |
|---|---|---|
| Nom du projet | PARA4 | `project.md` |
| Localisation | Les Ulis | `project.md` (titre) |
| Type général | Data Center | `project.md` (titre, non confirmé dans le champ dédié) |
| Préfixe paramètres partagés | `CHU_` | `project.md` |

---

## Proposition d'action immédiate

Avant toute génération de spécification JSON, je propose de collecter les informations minimales suivantes :

### Étape 1 — Extraction de la convention BIM

Pouvez-vous fournir, sous forme de texte ou tableau, les éléments suivants issus de `bim-convention.pdf` :

1. **Volume Strategy** : table des codes fichiers par discipline (particulièrement : quel code pour le lot SSI/Sécurité Incendie ?)
2. **Règle de nommage des vues** : format exact pour les vues insérées en feuilles
3. **Table des niveaux** : liste des niveaux du projet avec abréviations officielles
4. **Format des gabarits de vue et filtres** : convention de nommage

### Étape 2 — Liste des livrables

Pouvez-vous fournir la liste des plans attendus pour le lot SSI, idéalement sous la forme :

| Theme | Niveau | Bâtiment | Phase | Titre | Échelle |
|---|---|---|---|---|---|
| SDI | 00 | ... | ... | Plan de détection incendie - RDC | 1:100 |
| ... | ... | ... | ... | ... | ... |

### Étape 3 — Informations projet de base

Pouvez-vous compléter dans `project.md` :

- Confirmation du type d'établissement : Data Center régi par le Code du Travail, ou autre classification ?
- Liste des bâtiments (codes utilisés dans la maquette architecturale)
- Phases du projet (si découpage prévu)
- Constructeur SSI retenu (marque et gamme)

---

## Sortie JSON — État actuel

Compte tenu des données manquantes, je produis uniquement une **structure vide avec warnings** :

```json
{
  "project_tree": [],
  "views": [],
  "view_templates": [],
  "filters": [],
  "sheets": [],
  "schedules": [],
  "warnings": [
    "BLOQUANT — Convention BIM (bim-convention.pdf) non extraite : règles de nommage inconnues.",
    "BLOQUANT — Liste des livrables (deliverables-list.json) vide : aucune feuille ne peut être créée.",
    "BLOQUANT — Fiche projet (project.md) incomplète : type d'établissement, bâtiments, phases et constructeur SSI non renseignés.",
    "BLOQUANT — CCTP et CCFSSI non extraits : liste des équipements et zonage inconnus.",
    "INFO — Préfixe des paramètres partagés détecté : CHU_.",
    "INFO — Nom du projet détecté : PARA4 — Data center des Ulis.",
    "QUESTION — Le type 'Data Center' mentionné dans le titre correspond-il au Code du Travail (établissements industriels/tertiaires) ou à un classement ERP/ICPE spécifique ?",
    "QUESTION — La convention BIM du projet définit-elle un code discipline dédié au lot SSI (Sécurité Incendie) ? Si non, quel code originator/rôle doit être utilisé ?"
  ]
}
```

---

## Prochaine étape

Dès réception des informations demandées ci-dessus, je pourrai générer :

1. L'arborescence complète des vues SSI par thème et par niveau
2. Les gabarits de vue et filtres correspondants
3. La liste des feuilles rattachées aux livrables
4. Les nomenclatures d'équipements selon les catégories du lot

**Aucune génération définitive ne sera produite sans votre validation explicite des données complétées.**