# NOM-DU-PROJET — intitulé lisible

<!--
  Fiche lue par TOUS les agents au démarrage. C'est le premier fichier à
  remplir. Remplacez chaque section : ce qui reste en TODO sera signalé par
  les agents comme donnée manquante, jamais deviné.
-->

## Type d'établissement

TODO — ex. Data Center (code du travail), ERP type M, hôpital type U, industrie ICPE.
Le type conditionne la réglementation applicable et les exigences des Agents 3 et 4.

## Client

TODO — maître d'ouvrage et, le cas échéant, entreprise générale intermédiaire.

## Phasage

TODO — liste des phases du projet, avec le périmètre de chacune. Ces valeurs
alimentent le paramètre partagé de phase écrit sur chaque espace et chaque
équipement. Une boucle de câblage ne peut pas traverser deux phases.

- PHASE.01 : …
- PHASE.02 : …

## Bâtiments

TODO — codes des bâtiments tels qu'ils apparaissent dans la maquette
architecturale. Les zones ne traversent jamais un bâtiment.

## Constructeur SSI retenu

TODO — marque et gamme. Les règles détaillées (format d'adresse, limites par
boucle, plages réservées) vont dans `constructor-rules.md`, pas ici.

## Préfixe paramètres partagés : XXX_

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

TODO — certifications visées, exigences de disponibilité ou de redondance,
contraintes d'exploitation, particularités du site.

## Règles de complétion des espaces

<!--
  Optionnel. Sans cette table, l'Agent 2 reste strict : toute donnée absente
  de la maquette reste `null` avec un warning. Avec elle, il peut déduire —
  en traçant la règle appliquée dans `completion_source`.
-->

| Mot-clé dans le nom du local | Hauteur utile | Type de plafond |
|---|---|---|
| TODO | TODO | TODO |
