# V2 — Adapter la plateforme aux Outils Revit SSI Partners

Décision du 04/12/2026 : **option A**. La plateforme s'adapte à l'extension déjà installée sur
les postes (`SSIPartners.extension`, installateur `Installateur_SSI_Revit_2026.12.04.exe`). On ne
touche pas à leur installateur ni à leur code. Les agents réfléchissent, les boutons existants
exécutent.

> Le code de l'extension appartient à SSI Partners (usage interne). Rien n'en est copié dans ce
> dépôt : on n'y documente que les **formats d'échange** (noms de fichiers, dossiers, clés JSON,
> en-têtes CSV) et les fixtures de test sont écrites à la main.

## Ce que l'installeur met en place (relevé sans exécution)

- Paquet `SSIPartners.extension`, version `2026.12.04` (`version.txt` à la racine de l'extension),
  49 boutons sur 11 panneaux, `lib/` partagée. Empreinte SHA-256 du paquet vérifiée à l'installation,
  ancienne version gardée en `.ANCIENNE` et remise en place en cas d'échec.
- Prérequis : pyRevit. Facultatif : Python 3 + PyMuPDF (bouton Zoning seulement).
- Refuse de s'installer si une autre extension porte déjà `SSI.tab`. **Notre `SSI.extension`
  n'a pas d'onglet** (seulement `startup.py` + `lib/ssi_bridge/`) : pas de conflit, pas de collision
  de module.
- Chaque bouton commence par un contrôle de licence (serveur SSI Partners, une clé par poste,
  3 jours hors ligne) qui peut aussi imposer une mise à jour. **Conséquence : le pont ne peut pas
  déclencher leurs boutons.** Le projeteur les clique ; la plateforme lit ce qu'ils écrivent.

## Exports utiles à la chaîne

| Bouton | Où | Fichier | Contenu (clés de tête) | Agents |
|---|---|---|---|---|
| Analyse › Extraction FAR | `Documents/FAR_Audit/` | `extraction_{titre}_{AAAAMMJJ_HHMM}.json` | `date`, `modele`, `espaces[]` (numéro, nom, niveau, surface, hauteurs archi, vide de plénum, types de plafond, pente, `zones`, `contours`), `poutres`, `equipements`, `reseaux`, `erreurs`, `espaces_inutilisables` | 2, 4 |
| Analyse › Audit maquette | `Documents/FAR_Audit/` | `audit_{titre}_{AAAAMMJJ_HHMM}.json` | projet/affaire, liens, niveaux, phases, espaces/pièces, matériels (adresse, boucle, zone, placé/non placé), paramètres remplis | 11 |
| Projet › Espaces depuis archi | `Documents/SSI Partners Revit/rapports/` | `espaces_archi_{titre}_{horodatage}.json` | correspondance pièce ↔ espace, conflits, orphelins, avertissements | 2 |
| Câblage › Chemins SSI | `{dossier projet}/SSI_Audit/Chemins_{AAAAMMJJ_HHMM}/` | `chemins_ssi.csv`, `morceaux.csv`, `discontinuites.csv`, `anomalies.csv` (UTF-8 BOM) | classement SSI / ambigu / exclu par élément, continuité par morceau, trous | 6 |
| Câblage › Audit données | `{dossier projet}/SSI_Audit/…` | `equipements.csv`, `chemins_de_cables.csv`, `dictionnaire_parametres.csv`, `anomalies.csv` | qualité des données équipements | 11 |

À noter : `Chemins SSI` et `Audit données` écrivent à côté de la maquette et lisent
`SSI_cablage_config.json` au même endroit, pas dans `Documents`.

## Écarts à résoudre

1. **Noms de paramètres.** Extraction FAR lit des paramètres de zone **préfixés `CHU_` en dur**
   (`CHU_Zone_de_detection`, `CHU_Zone_d_extinction`, …). Sur un projet `BYES_` ou `SSIP_`, la
   colonne `zones` sortira vide sans erreur. À signaler à l'auteur de l'extension ; côté plateforme,
   l'import doit **détecter une colonne `zones` entièrement vide et le dire**, pas la transmettre.
   Plus largement, nos agents doivent écrire les noms de l'extension (`Adresse_Centrale`,
   `Numero_de_Ligne_BUS`, `Numero_Zone_de_detection`, `Adresse_de_point_de_detection`) : il faut
   une table de correspondance par projet, déclarée dans `project.md`, jamais en dur.
2. **Rattachement export ↔ projet.** Les fichiers sont nommés par le titre de la maquette Revit.
   `project.md` doit déclarer le ou les titres de maquette du projet. Un export dont le `modele` ne
   correspond pas est refusé, et le refus est affiché.
3. **Version.** Les exports ne portent pas la version de l'extension. Le pont (qui tourne dans
   Revit, sur le même poste) lit `version.txt` de l'extension installée et la rend par une route ;
   la plateforme l'enregistre à chaque import et signale une version différente de celle contre
   laquelle les lecteurs ont été éprouvés.

## Lots

**Lot 0 — Extraction PDF (CCTP, CCFSSI, fiches techniques).** Fait le 04/12/2026 : `sections.ts`,
`documents.ts`, champ `reads:` des prompts. Indépendant de l'extension.

**Lot 1 — Socle d'import (TDD).** Fait le 07/12/2026, sans interface : `imports.ts`, `importFromExtension`
(`runner.ts`), caducité par import (`staleImports` dans `workflow.ts`), section « Maquettes Revit »
de `project.md`. Le nom du sous-dossier d'Audit données reste à relever : son import par le poste
est refusé d'ici là. `platform/src/lib/imports.ts`. Décision du 04/12/2026 :
**lecture directe des dossiers du poste**, téléversement en secours. Les deux passent par la même
fonction d'import ; un téléversement est journalisé « origine non vérifiée ». `project.md` déclare
le ou les titres de maquette **et** leur dossier (Chemins SSI et Audit données écrivent à côté de
la maquette, souvent sur un partage).

- `EXTENSION_EXPORTS` déclare chaque export (bouton, dossier, motif de nom, format, agents
  destinataires) — comme `MODEL_INPUTS`, rien en dur ailleurs.
- Recherche des candidats dans les dossiers configurés, filtrés par titre de maquette, les plus
  récents d'abord.
- Import : copie dans `outputs/_imports/{export}/` avec SHA-256, horodatage, auteur, version de
  l'extension, chemin d'origine, journalisé dans `_status.json` (règle 3 du `CLAUDE.md`). Un agent
  aval dont l'import a changé depuis sa validation est **caduc**, comme pour un amont réexécuté.
- `readModelInput` devient une liste : un agent peut recevoir plusieurs relevés.

**Lot 2 — Lecteurs par export (TDD, fixtures écrites à la main).** Un lecteur par export qui
valide la forme, réduit ce qui ne sert pas au modèle (contours et points de mesure sont de la
géométrie : utiles à un script, pas à un LLM) et produit des constats explicites (colonne vide,
espaces inutilisables, erreurs d'extraction). Branchement : Agents 2 et 4 ← Extraction FAR
(+ Espaces depuis archi pour l'Agent 2) ; Agent 6 ← Chemins SSI ; Agent 11 ← Audit maquette.
À vérifier : quels contrôles `not_executed` de `conformity.ts` deviennent exécutables avec
l'Audit maquette au lieu de `control_export`.

**Lot 3 — Version de l'extension.** Route du pont qui rend la version installée ; affichage dans
`RevitBridge.tsx` ; version enregistrée au dossier de traçabilité.

**Lot 4 — Correspondance des paramètres.** Table par projet dans `project.md`, transmise aux
agents comme le préfixe aujourd'hui (`dataSources.ts`).

**Lot 5 — Produire leurs formats.** Ligne FAR de la NDC, CSV de bus, `config.json` des boutons
(Implanter FAR, Adresser boucle, Synoptique depuis plans) et `SSI_cablage_config.json`. Demande de
relever leurs schémas de configuration ; à planifier après les lots 1–2.

**Lot 6 — Opérations du pont redondantes.** Pour chacune des onze opérations, décider si un bouton
existant la remplace. Ne rien retirer avant qu'un import équivalent ait tourné sur un projet réel.
