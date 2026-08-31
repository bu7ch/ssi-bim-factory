# DC-DEMO — Data Center de démonstration

> Projet **entièrement fictif**. Locaux, équipements, adresses et consommations
> sont inventés. Il ne sert qu'à vérifier que la plateforme tourne de bout en
> bout, pas à évaluer la qualité de propositions SSI.

## Type d'établissement

Data Center — code du travail applicable. Pas de classement ERP pour la partie
technique ; le bâtiment d'accueil (FOH) est à qualifier.

## Client

Client fictif de démonstration.

## Phasage

- **DEMO.01** : bâtiment technique DT01 (salles serveurs, locaux techniques)
- **DEMO.02** : bâtiment d'accueil FOH (accueil, bureaux, circulations)

## Bâtiments

- `DT01` — bâtiment technique, niveaux 00 et 01
- `FOH` — front of house, niveaux 00 et 01

## Constructeur SSI retenu

CHUBB Aritech MxPro5 — règles détaillées dans `constructor-rules.md`.
Les valeurs de consommation du dossier de démonstration sont fictives et ne
proviennent d'aucune fiche technique réelle.

## Préfixe paramètres partagés : DEMO_

## Contraintes majeures

- 2 salles serveurs sous extinction gaz, agent extincteur non arrêté
- Détection très-haute sensibilité attendue dans les salles serveurs
- Mise en service par phase : une boucle de câblage ne peut pas mélanger
  DEMO.01 et DEMO.02

## Règles de complétion des espaces

| Mot-clé dans le nom du local | Hauteur utile | Type de plafond |
|---|---|---|
| Salle serveurs | hauteur brute − 0.60 m | Faux-plafond technique |
| Bureau, Accueil | 2.50 m | Faux-plafond acoustique |
| Local | hauteur brute | Dalle brute |
| Circulation | hauteur brute − 0.30 m | Faux-plafond acoustique |

## Documents non fournis

`bim-convention.md`, `bim-convention.pdf`, `cctp.pdf` et `ccfssi.pdf` sont
volontairement absents de la démonstration. Les agents le signalent et marquent
leurs propositions comme « à valider en l'absence de prescription projet » —
c'est le comportement attendu, pas un défaut.

L'absence de convention BIM est la plus visible : sans elle, l'Agent 1 n'a ni
codification de fichiers, ni table de niveaux, et le dit dans ses points de
vigilance.
