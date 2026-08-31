# Règles constructeur — CHUBB Aritech MxPro5

> **Valeurs de démonstration.** Elles ne proviennent d'aucune documentation
> constructeur réelle et ne doivent pas être reprises sur un projet.

## Format d'adresse

```
L{loop:02d}-{point:03d}
```

Exemple : boucle 1, point 45 → `L01-045`.

## Limites par entité

- Nombre maximal de points par boucle : **200**
- Nombre maximal de points par ZDA : non applicable sur cette gamme
- Nombre maximal de BUS : 2
- Nombre maximal de lignes par BUS : 4

## Plages réservées

| Boucle | De | À | Motif |
|---|---|---|---|
| toutes | 1 | 10 | modules système |

## Cadence d'incrémentation

Incrément de 1.

## Regroupement par type d'équipement

Non imposé. Les équipements sont adressés dans l'ordre de parcours de la boucle
défini par l'Agent 6.

## Contraintes spécifiques

- Les têtes d'aspiration sont traitées comme un point unique dans cette
  démonstration. **À confirmer** : certaines gammes les comptent pour plusieurs
  points de charge, ce qui changerait la charge réelle des boucles.
- Les buses d'extinction ne sont pas adressables : elles sont commandées par la
  centrale d'extinction, pas par la boucle SDI.

## Consommations

Voir `constructor-datasheets/`.
