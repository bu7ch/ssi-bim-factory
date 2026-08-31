# Note de bilan de puissance SMSI — projet DC-DEMO

**Statut : partiel, en attente des résultats du script de calcul.**

## Périmètre

Ce bilan couvre les 64 équipements SSI du projet DC-DEMO, bâtiments DT01 et FOH,
phases DEMO.01 et DEMO.02.

## Méthode

Sommation des consommations unitaires issues des fiches techniques constructeur,
multipliées par les quantités validées par l'Agent 5. Coefficient de sécurité de
1,25 appliqué (à confirmer via CCTP).

Le calcul arithmétique n'est pas réalisé par l'agent : il est délégué au script
aval, conformément au contrat décrit dans `power_balance_smsi.json`.

## Résultats

- Consommation totale en veille : [en attente du calcul aval] mA
- Consommation totale en alarme : [en attente du calcul aval] mA
- Consommation avec coefficient de sécurité : [en attente du calcul aval] mA

## Hypothèses et limites

- Consommations unitaires : fiches techniques du dossier de démonstration (valeurs fictives)
- Coefficient de sécurité 1,25 par défaut projet — à valider via CCTP
- Chute de tension en bout de boucle non intégrée à ce bilan
- Les buses d'extinction sont des équipements passifs : consommation nulle

## Traçabilité

Inventaire complet et consommations unitaires : voir `power_balance_smsi.equipment_inventory`.
