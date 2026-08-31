# Convention BIM — extrait exploitable

<!--
  Transcription des règles de nommage du projet, à l'usage des agents.

  Pourquoi ce fichier alors que `bim-convention.pdf` est déjà là : un PDF n'est
  pas transmis au modèle. Sans cet extrait, l'Agent 1 travaille sans convention
  et le signale à chaque exécution — c'est le comportement voulu, mais il ne
  produit alors qu'une proposition à valider de bout en bout.

  Ne recopiez pas la convention entière. Ces cinq sections sont ce que la chaîne
  consomme réellement. Une section laissée en TODO est signalée par les agents
  comme donnée manquante, jamais devinée.
-->

## 1. Codification des noms de fichiers

Format du projet :

```
TODO — ex. [PAYS]-[PROJET]-[PHASE]-[NIVEAU]-[ORIGINATEUR]-[TYPE]-[RÔLE]-[NUMÉRO]
```

| Nom de fichier | Contenu |
|---|---|
| TODO | TODO |

**Code du lot SSI** : TODO — originateur et rôle attribués à la sécurité
incendie. Si la convention n'en prévoit aucun, écrivez-le ici noir sur blanc :
l'Agent 1 le portera en point de vigilance au lieu d'inventer un code.

## 2. Nommage des vues insérées en feuilles

Format du projet :

```
TODO — ex. [État]_[Discipline]_[Niveau]_[NuméroPlan]_[Échelle]_[NomDeLaVue]
```

Codes d'état admis : TODO — ex. `SHA` (partagé), `PUB` (publié).

## 3. Table des niveaux

| Intitulé | Abréviation | Altimétrie projet | NGF |
|---|---|---|---|
| TODO | TODO | TODO | TODO |

Ces abréviations sont reprises telles quelles par les agents. Prévoyez aussi les
deux cas transverses : « aucun niveau applicable » et « plusieurs niveaux ».

## 4. Paramètres partagés

Préfixe du lot SSI : voir la ligne « Préfixe paramètres partagés » du
`project.md`. C'est elle qui fait foi à l'exécution.

Paramètres déjà existants sur le projet, à ne pas recréer : TODO.

## 5. Filtres et gabarits de vue

Format du projet : TODO — ex. `[EntrepriseOuCode]_[Description explicite]`, avec
le niveau ou le numéro de plan en suffixe.

Exemples d'autres lots, dont la SSI s'inspirera par analogie : TODO.
