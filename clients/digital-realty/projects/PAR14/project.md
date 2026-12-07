# PAR14 — Data center Digital Realty, Les Ulis

<!--
  Fiche lue par TOUS les agents au démarrage. C'est le premier fichier à
  remplir. Remplacez chaque section : ce qui reste en TODO sera signalé par
  les agents comme donnée manquante, jamais deviné.
-->

## Type d'établissement

Data center relevant du **Code du travail**, avec **Installations classées (ICPE)**
— CCFSSI ind. A, §1.2. Rubriques citées au §1.3 : combustion (3110), ateliers de
charge d'accumulateurs (2925-1), stockage de liquides inflammables (4734-2a),
installations frigorifiques (1185-2a) et stockage de fluide (1185-3-2).

- Bâtiment rectangulaire d'environ 19 500 m² au sol, sur 3 niveaux (R+2) plus une
  terrasse technique (CCFSSI §1.2).
- Plancher bas du dernier niveau à plus de 8 m du niveau d'accès des secours
  (CCFSSI §1.2).
- SSI de **catégorie A**, équipement d'alarme de **type 1**, SDI adressable et
  généralisé (CCTP P11, chap. 3, §1.1).
- Référentiels : règle **R7 de l'APSAD**, NF S 61-930 à 61-941, FD S 61-949,
  NF S 61-961, NF S 61-970, série NF EN 54 (CCFSSI §1.3).

## Client

- Maître d'ouvrage : **Digital Les Ulis** (Digital Realty) — convention BIM §3.3.
- Assistant maître d'ouvrage / project manager : ARCADIS.
- BET fluides : UNOVA / CCI — émetteur du CCTP SSI.
- Architecte : REID BREWIN ARCHITECTES. BET structure : TERRELL.
- Bureau de contrôle : SOCOTEC.
- Coordination SSI : **ACF**, 15 rue de Pontoise, 95220 Herblay — bureau
  d'ingénierie en sécurité incendie (convention BIM, page de garde). P. Zapparrata
  est l'émetteur du CCFSSI.
- Entreprise des lots techniques et émetteur de la convention BIM : Bouygues
  Energies & Services (marque Equans Data Centers), code `BYE`.
- Adresse : 14, rue de l'Orme à Moineaux, 91940 Les Ulis.

## Phasage

Projet organisé en **5 phases** (convention BIM §3.1), une par bloc technique :

- PAR14.01 : Shell & Core du bâtiment + fit-out de DT01 (4 data halls) + FOH + VRD
- PAR14.02 : fit-out de DT02 (4 data halls)
- PAR14.03 : fit-out de DT03 (4 data halls)
- PAR14.04 : fit-out de DT04 (4 data halls)
- PAR14.05 : fit-out de DT05 (4 data halls)

Ces valeurs vont dans le paramètre partagé `BYES_Phase` (convention §7.3.5). Seuls
les éléments de la phase en cours doivent figurer dans les modèles des lots
techniques ; un élément d'une phase ultérieure porte sa phase dans `BYES_Phase`.

Côté SSI, le CCTP P11 (chap. 3, §3.2) dit que le projet « n'est pas soumis à un
phasage de construction ». Il prévoit en revanche des mises en service anticipées
par *Fundamental Block* : chaque bloc sauf le n°01 a une « baie aveugle » qui
concentre les points SDI et CMSI de sa zone. C'est cohérent avec les 5 phases :
le bloc 01 est livré en phase 1 avec le Shell & Core.

Tout ce qui est hors blocs techniques — zone bureaux / livraison, circulations,
parties communes, terrasse technique — relève de **PAR14.01** (décision projeteur
du 07/12/2026). Les phases PAR14.02 à PAR14.05 ne portent que les espaces et
équipements de leur bloc, DT02 à DT05.

## Bâtiments

Un seul bâtiment, **PAR14** (convention BIM §7.3.1 et §7.3.4 :
Site > Bâtiments > Niveaux > Espaces).

TODO — code du bâtiment tel qu'il apparaît dans la maquette architecturale.

Niveaux de la convention BIM (§7.3.4) :

| Niveau | Abréviation | Altitude relative | NGF |
|---|---|---|---|
| LEVEL 00 | 00 | 0 m | 151,800 m |
| LEVEL 01 | 01 | 6,400 m | 158,200 m |
| LEVEL 02 | 02 | 10,20 m | 162,000 m |
| ROOF 01 | R01 | 12,800 m | 164,600 m |
| ROOF 02 | R02 | 14,000 m | 165,800 m |
| GANTRY LEVEL | ZZ01 | 15,530 m | 167,330 m |
| PARAPET LEVEL | ZZ02 | 20,000 m | 171,800 m |
| Plusieurs niveaux | ZZ | — | — |
| Sans niveau | XX | — | — |

Organisation (CCFSSI §1.2) : une zone bureaux / livraison et une zone technique
de **5 blocs**, DT01 à DT05. Au RDC comme au R+1, chaque bloc comprend 1 salle
informatique, 4 locaux batteries et 4 locaux électriques, plus une salle de
brassage au R+1. La convention (§3.1) compte 20 salles informatiques de 2,5 MW IT,
soit 4 data halls par bloc et 50 MW IT au total.

## Constructeur SSI retenu

TODO — aucun constructeur n'est retenu à ce stade. Le CCTP P11 cite **Chubb
« ou techniquement équivalent »** : DFA de type VEP, VLF500, indicateurs d'action
IA 2000. L'entreprise doit proposer marques et types dans le cadre de la liste
jointe (§1.14). Les règles détaillées (format d'adresse, limites par boucle,
plages réservées) vont dans `constructor-rules.md`, pas ici.

## Préfixe paramètres partagés : BYES_

<!--
  Code de l'entreprise responsable du lot SSI, selon la convention BIM du
  projet. Cette ligne surcharge la valeur par défaut de
  platform/src/config/brand.ts pour ce projet uniquement.
-->

## Maquettes Revit

<!--
  Titre de chaque maquette SSI du projet, tel que Revit l'affiche, et le
  dossier où le fichier est enregistré. Les relevés de l'extension Revit sont
  nommés par ce titre : c'est lui qui les rattache à ce projet. Le dossier
  sert aux relevés écrits à côté de la maquette (Chemins SSI, Audit données).
  Une ligne par maquette, par exemple :

    `PARA4_SSI_R26` — dossier : `\\nas\affaires\PARA4\Revit`

  précédée d'un tiret.
-->

TODO — aucune maquette déclarée.

## Contraintes majeures

Certification **LEED Gold** visée (convention BIM §3.1).

Demandes de la MOA/MOE (CCFSSI ind. A, §1.4) :

- **Extinction automatique** : brouillard d'eau pour les salles informatiques et
  les salles de réunion ; sprinkler pour les locaux techniques, les stockages et les
  circulations. Vannes à préaction asservies au SSI :
  - double détection ponctuelle (fumée + multicritère) en salles informatiques ;
  - simple détection pour les locaux sous sprinkler.
  - Pas d'extinction automatique dans les locaux GE.
- **Extinction indépendante du CMSI** ; la détection automatique est reliée au
  SDI (§2.2).
- **Temporisation de l'alarme** : 5 minutes, sauf les issues verrouillées dans le
  sens de l'évacuation, déverrouillées à T0. Service de sécurité 24 h/24.
- **Portes de recoupement des circulations** maintenues ouvertes, fermées sur
  détection automatique.
- **Ventilation des salles** : pas de commande d'arrêt de vitesse des CRAC, même
  sur commande de désenfumage. Préconisation du CSSI : réduire la vitesse des flux
  d'air en salle informatique sur DAI, et sécuriser les commandes manuelles d'arrêt
  du désenfumage au PCS.
- **Désenfumage des locaux batteries** commandé par l'UCMC du CMSI.
- **Facteur K** de 0,3 sur tous les volumes, sauf couloirs, stockages et bureaux
  où 0,3 ≤ K ≤ 1 selon l'usage (§2.1.1).
- **AES des DAS et de l'UGA** conformes NF S 61-940, autonomie de **12 heures**
  (§2.5).
- **Matériel central** en baie 19″ dans le local de sécurité, à l'accueil du RDC
  (CCTP chap. 3, §1.1).

Point connu du CCFSSI ind. A, partie IV : le tableau de désenfumage a quatre
colonnes de commandes, dont « DENFC (DAC) », mais ses lignes n'ont que trois
croix une fois extraites du PDF. Ce tableau doit être recopié en `.md` avant
d'être utilisé.

## Règles de complétion des espaces

<!--
  Optionnel. Sans cette table, l'Agent 2 reste strict : toute donnée absente
  de la maquette reste `null` avec un warning. Avec elle, il peut déduire —
  en traçant la règle appliquée dans `completion_source`.
-->

| Mot-clé dans le nom du local | Hauteur utile | Type de plafond |
|---|---|---|
| TODO | TODO | TODO |
