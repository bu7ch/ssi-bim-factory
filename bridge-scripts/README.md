# bridge-scripts — le pont vers Revit

Les agents ne touchent jamais Revit. Chaque agent produit une spécification JSON ; un script
de ce dossier la consomme et exécute le travail dans la maquette.

```
Agent LLM → JSON dans outputs/{agent}/ → pont pyRevit → maquette Revit
                                       ↘ rapport d'exécution → journal du projet
```

## Les onze opérations

| Opération | Agent | Écrit ? | Ce qu'elle fait |
|---|---|---|---|
| `prepare_model` | 1 | oui | Vues, vues de dessin, filtres, feuilles, nomenclatures |
| `create_spaces` | 2 | oui | Espaces MEP + repère de local |
| `apply_zoning` | 3 | oui | Zones ZD / ZMS / ZE sur les espaces |
| `annotate_risk` | 4 | oui | Analyse de risques publiée sur les espaces |
| `place_equipment` | 5 | oui | Implantation, coordonnées calculées sur le contour réel |
| `export_cable_paths` | 6 | **non** | Cheminements existants — **à lancer avant l'agent** |
| `apply_wiring` | 6 | oui | Repère de chaîne sur chaque équipement posé |
| `write_addresses` | 7 | oui | Adresse, boucle, BUS, ligne, zone |
| `populate_deliverables` | 8 | oui | Cartouches des feuilles, tri et groupement des nomenclatures |
| `draw_synoptics` | 9 | oui | Mise en page et tracé des graphes dans les vues de dessin |
| `write_power_data` | 10 | oui | Consommations sur les types, dimensionnement AES sur le projet |
| `control_export` | 11 | **non** | Inventaire de la maquette pour l'audit |

### Deux opérations d'une autre nature

`annotate_risk` et `write_power_data` **ne sont pas nécessaires** au fonctionnement de la
chaîne. Les Agents 4 et 10 produisent des études, consommées par d'autres agents ; rien dans
leurs sorties ne désigne un objet Revit à créer. Ce que ces deux opérations apportent est
autre chose : elles *publient* dans la maquette des données qui vivaient dans les seuls JSON.

- l'analyse de risques portée par les espaces permet de colorier un plan par sensibilité de
  détection, et de relire l'implantation contre l'analyse qui l'a motivée sans ouvrir deux
  fichiers ;
- les consommations portées par les **types de famille** permettent à une nomenclature Revit
  de recomposer le bilan de puissance depuis les équipements réellement posés. Le jour où
  quelqu'un ajoute deux détecteurs sans repasser par la chaîne, l'écart se voit dans Revit.

**La contrepartie est assumée** : ce sont les seules opérations qui écrivent dans des
paramètres que le pont invente, faute qu'aucun agent ne les déclare. Partout ailleurs, le pont
refuse d'inventer. Voir « Les paramètres que le pont pose » ci-dessous.

> **`prepare_model` a tourné sur un Revit réel** (Revit 2024 + pyRevit), sur une maquette
> vierge : essai à blanc, écriture, puis re-exécution idempotente (l'élément déjà créé est
> `skipped`, pas dupliqué). Ce premier essai a aussi trouvé et corrigé un bug réel : le message
> d'essai à blanc annonçait toujours 0 élément « serait créé » dans les dix scripts d'écriture,
> parce que `report.created()` n'est appelé que dans la passe d'écriture — voir « Points ouverts
> connus » dans `CLAUDE.md`. Les neuf autres opérations restent à éprouver une par une sur une
> maquette réelle du BE, avec ses locaux d'architecte, ses familles SSI et ses paramètres
> partagés chargés — ce premier essai n'avait aucune dépendance amont à satisfaire.

## Le sens de la chaîne

L'ordre des opérations n'est pas celui des agents. Deux d'entre elles vont dans l'autre sens :

```
export_cable_paths ──→ Agent 6 (il refuse de démarrer sans)
control_export     ──→ Agent 11 (trois contrôles du §14 en dépendent)
```

Et trois opérations se suivent obligatoirement, parce qu'elles se passent une identité :

```
create_spaces   pose {préfixe}Space_Ref sur les locaux
      ↓         … que place_equipment lit pour savoir où poser
place_equipment pose les équipements, marqués de leur local
      ↓         … que apply_wiring apparie aux points de boucle
apply_wiring    pose {préfixe}Repere sur chaque équipement
      ↓         … que write_addresses lit pour savoir où écrire l'adresse
write_addresses
```

### Les paramètres que le pont pose

La chaîne identifie ses objets par des repères — `SP-00-101`, `EQ-SP-00-101-DM-1` — qui
n'existent que dans les JSON. Sans les inscrire dans la maquette, aucun script aval ne
retrouve ce qu'un script amont a posé.

- **`{préfixe}Space_Ref`** sur les espaces — déjà déclaré par la chaîne, l'Agent 5 s'en sert.
- **`{préfixe}Repere`** sur les équipements — **convention propre au pont**, qu'aucun agent ne
  déclare. Elle est purement identifiante : elle ne décide de rien, elle rend adressable ce
  que la chaîne a déjà décidé.

Les deux opérations facultatives en ajoutent d'autres, **de nature différente** : celles-ci ne
rendent rien adressable, elles publient des données de contenu. C'est pourquoi elles sont
facultatives, et pourquoi le pont s'en tient là.

| Paramètre | Porté par | Écrit par |
|---|---|---|
| `{préfixe}Type_Local`, `Surveillance`, `Type_Detection`, `Quantite_Theorique` | les espaces | `annotate_risk` |
| `{préfixe}Conso_Veille_mA`, `Conso_Alarme_mA`, `Ref_Constructeur` | les **types** de famille | `write_power_data` |
| `{préfixe}AES_Modele`, `AES_Capacite_Ah`, `Conso_Veille_Totale_mA`, `Conso_Alarme_Totale_mA` | les informations du projet | `write_power_data` |

Tous doivent exister dans le fichier de paramètres partagés du projet — le pont n'en crée
aucun : créer un paramètre partagé engage la charte BIM du bureau d'études. Leur absence est
un refus, jamais un repli sur un champ voisin. Ils sont regroupés dans `model.py`, seul
fichier à modifier si le BE les nomme autrement.

> **Piège d'unités.** Les paramètres de consommation doivent être déclarés en **« Nombre »**,
> sans unité. Écrire 0,35 dans un paramètre typé « intensité » poserait 0,35 **ampère** au
> lieu de 0,35 milliampère : le bilan sortirait mille fois trop grand en restant cohérent avec
> lui-même. Le script le vérifie et refuse d'écrire s'il peut établir le contraire.

L'appariement des repères se fait par local et par famille, dans l'**ordre géométrique** —
abscisse, puis ordonnée, puis altitude. Deux détecteurs identiques dans un même local sont
interchangeables à ce stade ; ce qui compte est que l'ordre soit stable d'une exécution à
l'autre, sinon les adresses valsent à chaque reprise et le plan cesse de correspondre au
terrain.

## Installation

1. **pyRevit** sur le poste, avec le **serveur de routes activé** :
   `pyRevit > Settings > Routes` → cocher le serveur, port `48884`.
2. Déclarer l'extension :
   ```powershell
   pyrevit extend C:\ssi-bim-factory\bridge-scripts\pyrevit-extension
   ```
   ou copier `pyrevit-extension\SSI.extension` dans le dossier d'extensions de pyRevit.
3. Charger au projet les paramètres partagés du BE, **`Space_Ref` et `Repere` compris** — plus
   ceux du tableau ci-dessus si vous voulez `annotate_risk` et `write_power_data`.
4. Redémarrer Revit, ouvrir la maquette du projet.
5. Dans la plateforme, page d'un agent → **Exécution dans Revit**.

Le serveur n'écoute que sur `127.0.0.1`. La plateforme n'a **aucune authentification** :
exposer ces routes au réseau reviendrait à laisser n'importe quel poste écrire dans la
maquette du bureau d'études. `SSI_BRIDGE_URL` permet d'en changer, à vos risques.

## Le protocole

Deux routes, et une règle : la requête ne transporte pas les JSON, elle transporte leur
**chemin** et leur **empreinte SHA-256**. Le script relit les fichiers et vérifie les
empreintes avant d'ouvrir quoi que ce soit. Un agent relancé entre l'affichage de la page et
le clic du projeteur est ainsi détecté, et rien n'entre dans la maquette.

```
GET  /ssi/status    → version Revit, version pyRevit, document ouvert
POST /ssi/execute   → { job_id, agent, operation, outputs_root, specs[], prefix, dry_run }
                    ← { ok, created[], skipped[], failed[], trace[], error, export? }
```

Une opération consomme parfois la sortie d'**un autre agent** : implanter demande les règles
de l'Agent 5 *et* la géométrie des locaux de l'Agent 2. Chaque spécification porte donc son
chemin relatif à la racine des sorties du projet.

`ok` n'est jamais cru sur parole : la plateforme le recalcule à partir de `failed`. Un script
qui se déclare bon en portant des échecs est traité comme en échec.

### Les trois listes du rapport

- **`created`** — l'élément n'existait pas, il existe.
- **`skipped`** — il existait déjà. C'est le résultat **attendu** d'une seconde exécution :
  les scripts sont idempotents, on relance sans crainte après correction.
- **`failed`** — il n'a pas pu être créé, avec le motif.

### L'essai à blanc

Le premier clic, toujours. Il résout tout — familles, gabarits, contours de locaux, portes,
doublons de numérotation — et rend le même rapport **sans ouvrir de transaction**. Ouvrir une
transaction pour découvrir au sixième élément qu'un niveau n'existe pas laisserait la maquette
à moitié faite, ce qui est le pire des états.

## Ce que les scripts refusent de faire

Ils n'interprètent rien. Toute décision métier est déjà prise dans le JSON et validée par le
projeteur. **Une donnée manquante est une erreur, jamais une valeur par défaut** : un script
qui « complète » casse la traçabilité — la maquette ne porte plus ce qui a été signé, et
personne ne peut dire où la divergence est née.

Les refus rencontrés sur le jeu de démonstration, tous dus au schéma de sortie des agents :

| Refus | Agent | Ce qui manque |
|---|---|---|
| Gabarits de vue non créés | 1 | Un gabarit est un jeu de dérogations graphiques ; la spécification n'en porte que le nom |
| Filtres `parameter=…` non construits | 1 | La règle ne dit pas sur quelles catégories l'appliquer, et un filtre Revit en exige une |
| Catégories non devinées | 1 | « Détecteurs » n'a pas de correspondance vers les catégories Revit |
| Feuilles refusées en bloc | 1 | Huit feuilles numérotées `XXXXX` : Revit impose un numéro unique |
| Espace non créé | 2 | Aucun local d'architecte du même numéro — l'espace ne recouvrirait rien |
| Zone multiple non concaténée | 3 | Un paramètre ne porte qu'une valeur ; « ZD-001, ZD-002 » casserait tout filtre |
| Réseau d'aspiration non posé | 5 | `detector_unit_location: "local_technique_adjacent"` n'est pas un repère de local |
| Quantité jamais ajustée | 5 | Un écartement dépassé est signalé ; décider du nombre de détecteurs relève de l'analyse de risques |
| Champs de cartouche sautés | 8 | Ni équivalent natif Revit, ni paramètre partagé au suffixe attendu |
| Filtre de nomenclature refusé | 8 | « DEMO_Adresse renseignée » nomme une condition, pas un champ et un opérateur |
| Styles de trait non appliqués | 9 | `solid` / `dashed` nomment des motifs, pas des styles de ligne du projet |
| Équipements complémentaires non publiés | 4 | Du texte libre : « Déclencheur manuel à chaque issue (2 issues relevées) » — ni type ni quantité exploitables |
| AES non posée | 10 | La note nomme un modèle, pas un emplacement ; aucun local d'accueil désigné |
| Exports ASPIRE et notes techniques ignorés | 10 | Ce ne sont pas des objets Revit |
| Vue de dessin non vide | 9 | Superposer deux synoptiques ne se verrait qu'à l'impression |

Ces refus sont des informations : ils disent précisément ce qu'il manque aux spécifications
pour être exécutables. Voir « Points ouverts connus » dans `CLAUDE.md`.

## Éprouver sans Revit

Un faux serveur pyRevit rejoue le contrat en réutilisant les **vrais** modules livrés
(`job.py`, `report.py`). Seuls les appels à l'API Revit sont simulés.

```bash
python3 bridge-scripts/tests/fake_pyrevit.py          # scénario « conforme »
SSI_FAKE_SCENARIO=ecarts python3 bridge-scripts/tests/fake_pyrevit.py
```

Puis, dans un autre terminal, la plateforme (`npm run dev`) : les boutons « Exécution dans
Revit » répondent pour de bon, avec des rapports complets. Quatre scénarios :

| Scénario | Ce qu'il éprouve |
|---|---|
| `conforme` | La maquette reflète le plan — les dix contrôles de l'Agent 11 s'exécutent |
| `ecarts` | Adresse absente, valeur divergente, paramètre non écrit, adresse orpheline, collision |
| `menteur` | Le script se déclare `ok` en portant des échecs — la plateforme doit le refuser |
| `vide` | Revit ouvert sans document |

Et les deux modules qui se vérifient seuls, sans rien lancer :

```bash
python3 bridge-scripts/tests/test_job.py        # la porte d'entrée du pont
python3 bridge-scripts/tests/test_geometry.py   # le calcul d'implantation
```

`geometry.py` ne dépend d'aucune API Revit, délibérément : c'est ce qui rend la partie la plus
délicate du placement — grille dans un local en L, retrait des murs, position près d'une porte
— éprouvable sur un poste sans Revit.
