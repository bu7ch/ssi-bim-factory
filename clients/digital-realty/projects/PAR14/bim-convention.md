# Convention BIM — extrait exploitable

<!--
  Transcription des règles de nommage du projet, à l'usage des agents.

  Source : FR-PAR14-XXXX-XX-BYE-ST-J-07000, révision C01 du 29/10/2025
  (émetteur Bouygues Energies & Services), 76 pages. Les références entre
  parenthèses renvoient à ses articles.

  Ce fichier ne recopie pas la convention : il en garde ce que la chaîne
  consomme. Une règle absente de la convention est écrite comme absente, jamais
  complétée par analogie.
-->

## 1. Codification des noms de fichiers

La codification détaillée renvoie à un document du client que la convention ne
reproduit pas : `EMA-BIM-DEGA-XX-BAR-ST-J-00100_P01_NAMING CONVENTION` (§7.1).
**Ce document n'est pas au dossier du projet** : la liste complète des codes
(type, rôle, plages de numéros) n'est donc pas connue.

Format du projet, relevé sur la référence de la convention elle-même :

```
[PAYS]-[PROJET]-[PHASE]-[NIVEAU]-[ORIGINATEUR]-[TYPE]-[RÔLE]-[NUMÉRO]   + indice de révision
FR-PAR14-XXXX-XX-BYE-ST-J-07000                                           C01
```

Volume Strategy **donnée à titre d'exemple**, « ajustée après signature du
contrat » (§7.2). La version de référence est sur ACC, sous Shared BIM
Environment > Z – Reference, et n'est pas au dossier.

| Nom de fichier | Contenu |
|---|---|
| FR-PAR14-ZZZZ-ZZ-BYE-M3-W-00000 | Modèle de référence |
| FR-PAR14-ZZZZ-ZZ-TER-M3-S-20000 | Structure |
| FR-PAR14-ZZZZ-ZZ-RBA-M3-A-30001 | Architecture |
| FR-PAR14-ZZZZ-ZZ-RBA-M3-A-40001 | Architecture |
| FR-PAR14-ZZZZ-ZZ-BYE-M2-S-33000 | Réservations |
| FR-PAR14-ZZZZ-ZZ-IMO-M3-M-50000 | CVC (mechanical) |
| FR-PAR14-ZZZZ-ZZ-IMO-M3-Y-58000 | Plomberie |
| FR-PAR14-ZZZZ-ZZ-IMO-M3-E-60000 | Électricité |

Un modèle dédié aux réservations est partagé par les lots techniques (§7.2).

**Code du lot SSI : aucun.** La Volume Strategy d'exemple ne nomme pas la
sécurité incendie. La « Fire detection » n'apparaît que dans le tableau des
couleurs de fédération (§6.5), sans code de fichier. L'originateur, le rôle et
le numéro du modèle SSI sont à demander au BIM Manager.

Indice, **pas une règle** : le CCTP SSI du projet est codé
`FR-PAR14-ZZZZ-ZZ-IMO-SP-E-64000`, c'est-à-dire rôle `E` et numéro dans la plage
60000 de l'électricité. C'est la référence d'un document émis par le BET (IMO),
pas l'attribution d'un code de modèle à l'entreprise SSI.

## 2. Nommage des vues insérées en feuilles

Les vues utilisées dans les feuilles sont **séparées des vues de travail** dans
l'arborescence du projet (§7.3.7). Format :

```
[État]_[Discipline]_[Niveau]_[NuméroPlan]_[Échelle]_[NomDeLaVue]
```

Exemples de la convention :

- `SHA_A_00_30000_50_Exemple` : vue architecturale partagée, niveau 00, au 1/50,
  insérée dans le plan 30000. Le texte français dit « plan 10000 », l'anglais
  « sheet 30000 » : c'est le code qui fait foi.
- `PUB_M_01_50000_100_Exemple` : vue CVC publiée, niveau 01, au 1/100, insérée
  dans le plan 50000.

Codes d'état admis : `SHA` (partagé) et `PUB` (publié). Aucun autre n'est
défini, notamment pour une vue en cours.

Discipline : une lettre, la même que le rôle des noms de fichiers (`A`
architecture, `M` CVC…). La convention ne donne pas la lettre de la SSI.

Règles d'usage des vues (§7.3.7) :

- Gabarit de vue appliqué à **toutes** les vues imprimées ou exportées.
- Pas d'élément masqué dans la vue, pas de remplacement graphique par élément.
  Les remplacements de visibilité/graphisme ne sont tolérés que sur les liens
  Revit.
- Discipline correcte attribuée à chaque vue.
- Découpages en **vues dépendantes**, la vue parente gardant le plan d'ensemble.
- Nomenclatures faites **uniquement** avec l'outil de nomenclature de Revit : vues
  de dessin, DAO importée, textes ou lignes de dessin sont interdits.
- Ne pas déplacer, même légèrement, une vue posée sur sa feuille : le comparateur
  de révisions verrait tout le plan modifié.
- Plans, coupes, élévations et détails créés avec les outils natifs de Revit.
- Découpage des zones de cadrage commun à tous les lots autant que possible, avec
  des zones de définition établies en concertation (§7.3.3).

## 3. Table des niveaux

Arborescence spatiale : Site > Bâtiments > Niveaux > Espaces (§7.3.4).

| Intitulé | Abréviation | Altimétrie projet | NGF |
|---|---|---|---|
| NO LEVEL APPLICABLE | XX | — | — |
| MULTIPLE LEVELS | ZZ | — | — |
| LEVEL 00 | 00 | 0 m | 151,800 m |
| LEVEL 01 | 01 | 6,400 m | 158,200 m |
| LEVEL 02 | 02 | 10,20 m | 162,000 m |
| ROOF 01 | R01 | 12,800 m | 164,600 m |
| ROOF 02 | R02 | 14,000 m | 165,800 m |
| GANTRY LEVEL | ZZ01 | 15,530 m | 167,330 m |
| PARAPET LEVEL | ZZ02 | 20,000 m | 171,800 m |

Seul nom donné au-dessus des niveaux : « Datacenter ». La convention annonce les
noms du site, du bâtiment et des niveaux, mais ne précise pas si « Datacenter »
nomme le site ou le bâtiment.

## 4. Paramètres partagés

Préfixe du lot SSI : voir la ligne « Préfixe paramètres partagés » du
`project.md`. C'est elle qui fait foi à l'exécution.

Règle (§7.3.8) : tout paramètre créé par une entreprise est un **paramètre
partagé** et commence par le **code de cette entreprise**.

Les paramètres communs du projet sont dans un fichier texte sur ACC, sous
Shared BIM Environment > Z – Reference > Parameters. **Ce fichier n'est pas au
dossier du projet** : la liste ci-dessous est incomplète.

Paramètres déjà existants sur le projet, à ne pas recréer :

- `BYES_Phase` : phase de l'élément (§7.3.5). Valeurs admises : `PAR14.01` à
  `PAR14.05`. Seuls les éléments de la phase en cours figurent dans les modèles ;
  un élément d'une phase ultérieure porte sa phase dans ce paramètre. Le
  périmètre de chaque phase est dans `project.md`.

`BYES_Surface libre grille AN` et `BYES_Repere de circuit` sont cités comme
**exemples** de nommage. Rien ne dit qu'ils existent dans le fichier du projet.

## 5. Filtres et gabarits de vue

Format du projet (§7.3.9) :

- **Filtres** : `[Entreprise]_[Description explicite]`, le plus court possible.
- **Gabarits** : `[Entreprise]_[Discipline]_[Description]`, avec le **niveau ou le
  numéro de plan en suffixe** quand le gabarit est propre à un niveau (plage de
  vue, vue liée) ou à un plan.

Exemples d'autres lots, dont la SSI s'inspirera par analogie :

- Filtres : `ENT_Luminaires A1`, `ENT_Luminaires non A1`, `ENT_Coupes de travail`.
  En anglais : `COM_Lights A1`, `COM_WIP Section views`.
- Gabarits : `ENT_CVC_Cheminements hydrauliques R1`,
  `ENT_ELE_Plan d'éclairage 12240`. En anglais : `ENT_M_Piping routings 01`,
  `ENT_E_Small power implantation 12240`.

La discipline du gabarit est en toutes lettres dans les exemples français
(`CVC`, `ELE`) et en une lettre dans les exemples anglais (`M`, `E`). La
convention ne tranche pas entre les deux, et ne donne aucun exemple SSI.

## Autres règles de modélisation

- **Informations sur le projet** (§7.3.1) : nom de l'entreprise, intitulé du lot
  en anglais, « DIGITAL LES ULIS », « Rue de L'orme à Moineaux, 91940 LES ULIS »,
  « DIGITAL LES ULIS PAR14 », « PAR14 ».
- **Coordonnées** (§7.3.2) : coordonnées partagées récupérées du modèle de
  référence. Liens insérés en « Automatique – À l'emplacement partagé ».
- **Sous-projets** (§7.3.6) : quadrillages et niveaux dans « Quadrillages et
  niveaux partagés » ; liens Revit dans des sous-projets commençant par
  `Z_LINK` ; un sous-projet dédié pour les éléments lourds ou très nombreux.
- **Familles** (§7.3.10, recommandation) : familles d'objets nommées entreprise,
  catégorie, nom de la famille ; familles d'annotation nommées entreprise,
  catégorie, paramètres affichés.
- **Fédération** (§6.5) : la discipline « Fire detection » (équipements,
  canalisations, raccords) a une couleur propre dans le modèle de synthèse. La
  couleur elle-même ne sort pas à l'extraction du PDF.
