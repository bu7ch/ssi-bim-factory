# Règles constructeur — MARQUE GAMME

<!--
  Saisi par le projeteur en début de projet. L'Agent 7 REFUSE de démarrer
  sans ce fichier : il n'invente aucun format d'adresse ni aucune limite par
  défaut. Le cahier des charges est explicite — aucune limitation générique,
  tout dépend du matériel retenu.

  Structure attendue : voir prompt Agent 7 §3.
-->

## Format d'adresse

TODO — ex. `L{loop:02d}-{point:03d}` pour « boucle 1, point 45 » → `L01-045`.
L'agent reproduit ce format à l'identique.

## Limites par entité

- Nombre maximal de points par boucle : TODO
- Nombre maximal de points par ZDA (si le constructeur utilise cette notion) : TODO
- Nombre maximal de BUS : TODO
- Nombre maximal de lignes par BUS : TODO

## Plages réservées

TODO — intervalles à ne pas attribuer (modules système, maintenance, extension future).

| Boucle | De | À | Motif |
|---|---|---|---|
| TODO | TODO | TODO | TODO |

## Cadence d'incrémentation

TODO — incrément de 1 par défaut. Certains constructeurs préfèrent des sauts
de 5 ou 10 pour laisser des adresses libres entre équipements.

## Regroupement par type d'équipement

TODO — oui/non. Si oui, préciser l'ordre des plages par type.

## Codes de type d'équipement

TODO — codes courts éventuels à insérer dans l'adresse ou en paramètre séparé.

## Contraintes spécifiques

TODO — tout ce qui sort du standard. Exemples fréquents :
- « les têtes d'aspiration comptent pour N points de charge sur la boucle »
- « les modules de zone doivent être en début de boucle »

## Consommations

Les consommations unitaires (courant de veille, courant d'alarme, courant de
mise en sécurité) vont dans `constructor-datasheets/`, une fiche par référence
produit. L'Agent 10 refuse de démarrer sans elles et n'utilise jamais de
valeur « typique » à la place.
