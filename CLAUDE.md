# SSI BIM Factory — mémo pour les sessions Claude Code

Plateforme multi-agent qui produit les livrables SSI (Sécurité Incendie) sous Autodesk Revit
pour un bureau d'études. 11 agents en chaîne, de la préparation de maquette au contrôle
qualité final.

## Le principe : une chaîne, pas une boîte à outils

Les agents ne sont **pas** librement mobilisables. Un agent n'est lançable que si toutes ses
dépendances amont portent `ready_for_next_agent: true`.

Les dépendances sont déclarées dans le header YAML de chaque prompt (`depends_on`, `produces`)
et lues à l'exécution par `platform/src/lib/workflow.ts`. **Rien n'est codé en dur** : modifier
un `depends_on` change la chaîne, sans toucher au code de la plateforme.

Ces dépendances forment un graphe, pas un rail linéaire : les Agents 8, 9 et 10 se débloquent
ensemble dès l'Agent 7 validé.

```
1 → 2 → 3 → 4 → 5 → 6 → 7 → ┬→ 8  ┐
                             ├→ 9  ├→ 11
                             └→ 10 ┘
```

Le projeteur peut court-circuiter la règle, avec motif obligatoire et journalisation.

## Les 5 pièges à ne jamais réintroduire

**1. Un LLM interprète, un script exécute.** Trois agents sont bâtis sur ce partage, et il
vaudra pour tout ce qui s'y ajoutera.

L'**Agent 10** structure le calcul (inventaire, consommations unitaires sourcées, formules,
coefficients) ; `calculator.ts` exécute les sommes. L'**Agent 7** traduit les règles
constructeur écrites en prose — format d'adresse, limites, plages réservées, cadence, types
non adressables — et numérote les boucles ; `addressing.ts` attribue les adresses, saute les
plages réservées, contrôle l'unicité, la limite et le format. L'**Agent 8** décide ce que porte
chaque livrable — cartouche, légende, champs, tri — et déclare un **sélecteur** par livrable ;
`deliverables.ts` reconstitue l'inventaire depuis les Agents 3, 5 et 7, remplit les lignes,
ventile les quantités et exécute le contrôle croisé du §14.

Dans les trois cas l'agent marque ses résultats `computed_by_downstream_script`, le script les
remplace et rend une trace. Dans les trois cas c'est le même argument : sur des centaines
d'équipements, un LLM le fait *presque* toujours bien, et « presque » ne convient pas à un
livrable signé. Une erreur de sommation ne se voit pas à la lecture ; un doublon d'adresse non
plus — il se découvre à la mise en service, quand deux détecteurs répondent au même appel.

L'Agent 8 ajoute un argument propre : le §14 fait de la cohérence quantitative le contrôle
central du livrable. **Un contrôle ne peut pas être déclaré par celui qui le subit.** L'agent
écrivait lui-même `cross_check_quantities_with_agent5: "match"` après avoir recopié les lignes
à la main — il n'attestait que de sa propre bonne foi.

L'**Agent 11** pousse l'argument à sa conclusion, et **inverse l'ordre des passes** : les
contrôles du §14 ne se déclarent pas, ils sont fixés. `conformity.ts` les exécute en passe 1 ;
l'agent lit les constats en passe 2 et rédige criticité, pointeurs de correction et décision de
livraison. Trois contrôles exigent l'export de la maquette, qui n'existe pas : ils ressortent
**`not_executed`, jamais `passed`** — un contrôle qu'on n'a pas pu faire n'est pas un contrôle
réussi, et le dossier n'est pas prêt tant qu'ils n'ont pas tourné. Avant ce partage, l'agent en
déclarait deux « conformes » sur une source qui ne lui avait jamais été fournie.

Le partage se pose toujours à la même question : **est-ce que ça s'interprète, ou est-ce que ça
se déroule ?** Lire « les têtes d'aspiration comptent pour un point » demande un modèle. Sauter
une plage réservée n'en demande aucun. Ne « simplifiez » jamais en rendant à l'agent ce qui se
déroule.

**2. Les agents ne touchent pas Revit.** Chaque agent produit une **spécification JSON** dans
son dossier `outputs/XX-.../`. Un script pyRevit (dans `bridge-scripts/`) la consomme et exécute
le travail dans la maquette. Les agents disent *quoi* et *comment*, jamais *où exactement* :
les coordonnées géométriques restent calculées par le script à partir de la géométrie réelle
du local.

Le pont est un serveur de routes pyRevit tournant **dans** Revit — le seul endroit d'où l'on
peut ouvrir une transaction. `bridge.ts` appelle `127.0.0.1:48884`, jamais le réseau : la
plateforme n'a aucune authentification. La requête ne transporte pas les JSON mais leur
**chemin et leur empreinte SHA-256** ; le script relit les fichiers et refuse de démarrer si
l'empreinte a changé. Sur un livrable signé, « le script a tourné » ne vaut rien sans « sur
ces octets-là ».

Onze opérations couvrent les onze agents. Deux d'entre elles sont d'une autre nature :
`annotate_risk` (Agent 4) et `write_power_data` (Agent 10) ne sont **pas nécessaires** à la
chaîne — ces agents produisent des études, et rien dans leurs sorties ne désigne un objet
Revit à créer. Elles *publient* dans la maquette des données qui vivaient dans les seuls JSON,
pour qu'un plan se colorie par sensibilité de détection et qu'une nomenclature Revit recompose
le bilan de puissance depuis les équipements réellement posés.

La règle des scripts est celle des agents, en plus stricte : **une donnée manquante est une
erreur, jamais une valeur par défaut**. Le pont ne crée pas un gabarit de vue dont il n'a que
le nom, ne construit pas un filtre dont la règle ne dit pas sur quelles catégories l'appliquer,
ne pose pas un espace là où aucun local d'architecte ne correspond, ne concatène pas deux
zones dans un paramètre qui n'en porte qu'une, et n'ajuste jamais une quantité d'équipements.
Ces refus ne sont pas des lacunes à combler dans le script : ce sont des lacunes de la
spécification, qu'il rend visibles.

**Le pont pose deux repères, et c'est ce qui rend la chaîne reprenable.** `{préfixe}Space_Ref`
sur les espaces — déjà déclaré par la chaîne — et `{préfixe}Repere` sur les équipements, que
le pont ajoute de son chef. Sans eux, aucun script aval ne retrouve ce qu'un script amont a
posé : l'Agent 7 ne saurait pas sur quel détecteur écrire l'adresse `L01-012`. L'appariement
se fait dans l'**ordre géométrique**, pour qu'une reprise n'y change rien.

Les deux opérations facultatives ajoutent onze autres paramètres, tous inventés par le pont.
C'est la contrepartie assumée d'avoir voulu publier des études dans la maquette, et c'est
**la seule entorse** à la règle du non-inventé. Tout est regroupé dans `model.py`
(`SUFFIXES_RISQUE`, `SUFFIXES_PUISSANCE`, `SUFFIXES_AES`) : un seul fichier à modifier si le
BE les nomme autrement, et une liste exhaustive de ce que le pont ajoute.

Un piège s'y attache : les consommations doivent viser des paramètres **sans unité**. Écrire
0,35 dans un paramètre typé « intensité » pose 0,35 ampère et non 0,35 milliampère — le bilan
sort mille fois trop grand *en restant cohérent avec lui-même*, donc invisible. `agent10.py`
le vérifie et refuse d'écrire quand il peut établir le contraire.

Deux opérations vont dans l'autre sens — elles rapportent la maquette aux agents plutôt que
l'inverse. `export_cable_paths` alimente l'Agent 6, qui refuse de démarrer sans l'inventaire
des cheminements existants ; `control_export` alimente l'Agent 11. `MODEL_INPUTS` dans
`bridge.ts` déclare ce que la maquette rend à quel agent, et `buildAgentInput` l'injecte.

L'**essai à blanc** est le premier clic. Il résout tout — niveaux, gabarits, catégories,
cartouche, doublons de numérotation — et rend le rapport complet sans ouvrir de transaction.
Une écriture de maquette qui découvre son erreur au sixième élément laisse la maquette à
moitié faite, ce qui est le pire des états.

**3. Chaque validation projeteur est journalisée.** Toute écriture passe par
`platform/src/lib/runner.ts`, qui met à jour le `_status.json` du dossier de sortie en même
temps que les fichiers : qui a produit quoi, qui a validé quand, quels contournements avec
quel motif. C'est l'audit trail du projet, indispensable pour un livrable signé. N'écrivez
jamais dans `outputs/` sans passer par le runner — y compris depuis le chat, qui produit via
`applyAgentBlocks` et retombe donc à `ready_for_next_agent: false` comme le bouton « Lancer ».

Le journal enregistre le geste ; il ne dit pas ce qu'il valait. Trois garde-fous s'y ajoutent :
un agent sans aucune sortie ne peut pas être validé (le bouton grisé ne suffit pas, le
formulaire reste postable), une validation dont un amont a été réexécuté depuis est signalée
**caduque** (`staleBy` dans `workflow.ts`), et surtout **valider, c'est répondre**.

Chaque entrée de `warnings` — que les onze prompts imposent déjà — devient un **point de
vigilance** (`vigilance.ts`) présenté seul au projeteur, qui doit le trancher : *accepté*,
*arbitré* (motif obligatoire) ou *à corriger*, ce dernier maintenant la porte fermée. La
réponse est journalisée avec l'énoncé. Les points sont refaits à chaque production, **sans
report des réponses précédentes** : une nouvelle sortie est une nouvelle lecture.

Cela n'empêche pas de tout accepter d'un clic. Ce n'est pas le but : le but est que
l'acceptation soit nominative, horodatée et attachée à l'hypothèse précise, au lieu d'être
noyée dans un `warnings` que personne n'ouvrait.

**4. Les blocs JSON ne s'affectent pas par leur rang.** `blocks.ts` route chaque bloc d'une
réponse vers le fichier déclaré dont il porte le nom : d'abord les blocs consolidés (plusieurs
fichiers dans un seul objet, entourés de `status` / `warnings` / `qa_report`), puis ceux qui
n'en nomment qu'un. Le repli par rang ne sert que si **aucun** nom n'a été reconnu — mélanger
les deux remplirait les fichiers restants avec ce qui traîne, et une phase A écrirait le
livrable de la phase B. En mode réel, l'affectation par rang mettait le bilan de puissance
dans le fichier de dimensionnement AES sur dix agents sur onze, sans que rien ne proteste.

**5. Les sorties sont versionnées.** Chaque exécution archive son résultat dans
`outputs/XX-.../_versions/NNN/`, avec un `index.json` qui dit quand, par qui, dans quel mode,
et quelle version le projeteur a validée. Rien n'est purgé, y compris par « Réinitialiser » :
`listFilesRecursive` ne descend pas dans `_versions/`. Sans cet historique, découvrir tard
qu'un agent amont était faux coûte de tout refaire à l'aveugle — et c'est ce coût qui pousse
à contourner la chaîne plutôt qu'à la reprendre.

## Ce qui coûte des jetons, et pourquoi c'est réglé ainsi

Chaque agent reçoit le contexte projet et **les sorties de ses dépendances directes** (jamais
transitives). Quatre règles gouvernent ce qui part au modèle, et ce qu'il en coûte.

Les deux premières réduisent la masse envoyée — elles ont divisé la charge par plus de deux
sur la chaîne de démonstration :

- **`_agent_response.md` n'est pas un livrable.** La réponse brute contient déjà, mot pour
  mot, le JSON écrit à côté. La compter comme livrable la réinjectait dans chaque agent aval,
  où elle pesait de 26 à 69 % de la charge, en pure redite. Elle reste archivée et
  téléchargeable — c'est la trace de ce que le modèle a dit — mais `readOutputs` l'exclut.
- **Le JSON part sans indentation.** Les fichiers restent indentés sur le disque (ils se
  relisent, et Dynamo les consomme), mais `forModel` dans `dataSources.ts` les recompacte pour
  le prompt. Sur des centaines d'équipements, l'indentation est un tiers de la masse et
  n'apprend rien au modèle.

Une troisième décide **qui** reçoit les documents lourds :

- **Le CCTP et le CCFSSI ne partent qu'aux agents qui les lisent.** Extraits en texte et
  découpés par article (`sections.ts`, `documents.ts`), ils pèsent ~150 000 caractères sur
  PARA4. Un agent les déclare dans son header (`reads: [cctp, ccfssi, datasheets]`), et ils
  rejoignent **le bloc de son prompt**, pas le bloc projet : le cache d'une heure expire entre
  deux validations, et les sept agents qui ne les lisent pas paieraient sinon leur écriture.
  Une lecture inconnue dans un header lève une erreur plutôt que de priver l'agent en silence.
  Le découpage suit la numérotation **imprimée**, même incohérente (le chapitre 3 du CCTP
  PARA4 repart à 1.1) : c'est elle que le projeteur retrouvera, et la page lève l'ambiguïté.
  La convention BIM n'en fait pas partie : son extrait `.md` fait foi.

Les deux suivantes réduisent ce qui est **facturé** à masse égale :

- **L'entrée est rangée du plus stable au plus changeant.** `buildAgentInput` ne rend plus un
  couple `system`/`user` mais trois blocs — contexte projet, prompt de l'agent, sorties amont —
  et `model.ts` pose un point de cache après chacun. Anthropic ne met en cache qu'un
  **préfixe** : dans l'ordre inverse, rien ne serait réutilisable. Le premier bloc est
  identique pour les treize appels d'une chaîne, il gagne dès le premier déroulé ; les deux
  autres sont un pari sur la réexécution. Le seuil de rentabilité est à trois usages du même
  bloc (écriture au double, relecture au dixième), et `_usage.json` compte désormais les
  jetons lus et écrits en cache pour que le pari soit vérifiable plutôt que cru.
- **Le palier de modèle est déclaré par agent.** Le `model:` du header YAML était lu, affiché,
  et jamais utilisé : `runner.ts` appelait la variable d'environnement pour les onze. Il fait
  foi maintenant, résolu par `MODEL_TIERS` dans `dataSources.ts`. Les Agents 7 et 8 sont sur
  `sonnet` — l'un alloue des adresses selon des règles constructeur, l'autre joint des JSON
  amont ; ni l'un ni l'autre n'arbitre. `ANTHROPIC_MODEL` reste une épingle qui force toute la
  chaîne sur un modèle, pour comparer deux générations. Le modèle réellement utilisé est écrit
  au dossier de traçabilité : sur un livrable signé, on ne le suppose pas.

Ce qui traverse le réseau obéit à la même logique : le visualiseur reçoit un aperçu borné
(`PREVIEW_BYTES`), le fichier entier s'exporte ; le prompt d'un agent a sa propre page plutôt
que d'alourdir chaque affichage.

Le stockage suit la même règle que le réseau : ce qui est identique n'est écrit qu'une fois.
Les versions archivent l'état complet du dossier de sortie, mais une exécution ne change qu'un
ou deux fichiers — d'où l'adressage par empreinte SHA-256 dans `_versions/_blobs/`. Mesuré sur
deux déroulés de la chaîne de démonstration : 518 Ko de copies intégrales pour 247 Ko réels.

## Deux façons de ne pas produire une étape

À ne pas confondre, elles ne disent pas la même chose au signataire :

- **Contournement** (`override`) — « je passe outre une dépendance non validée ». L'agent
  travaille sur des entrées incertaines. Motif obligatoire.
- **Sans objet** (`not_applicable`) — « cette étape n'existe pas sur ce projet ». L'agent ne
  produit rien et cesse de bloquer ses voies aval. Refusé s'il a déjà des sorties. Motif
  obligatoire, et c'est une **réduction du périmètre livré** : le dossier de traçabilité la
  porte en réserve, en tête.

## Un projet s'archive, il ne se supprime pas

`archiveProject` déplace `clients/{client}/projects/{projet}/` vers
`clients/{client}/archived/`, et c'est tout ce que l'interface sait faire. Il n'y a pas de
bouton de suppression définitive, délibérément : un projet porte ses journaux de validation
horodatés, ses contournements motivés, les rapports de l'Agent 11 et les pièces contractuelles.
Ces artefacts sont ceux d'un livrable signé — ils survivent à l'affaire, et ne doivent pas
pouvoir disparaître sur un clic.

`archived/` est **frère** de `projects/`, pas un sous-dossier : le projet quitte le sélecteur
sans qu'aucun filtre ne soit ajouté aux lectures. Si vous ajoutez un chemin dans `paths.ts`,
gardez cette propriété — un `projects/_archived/` obligerait `listProjects` à filtrer, et le
filtre serait oublié un jour.

## Où trouver quoi

| Quoi | Où |
|---|---|
| Prompts des 11 agents | `.claude/agents/agentN-*.md` (relus à chaque requête, pas de redémarrage) |
| Copie de référence des prompts | `agents-source/` |
| Moteur de la chaîne | `platform/src/lib/workflow.ts` |
| Exécution et journal | `platform/src/lib/runner.ts` |
| Lecture d'une réponse d'agent | `platform/src/lib/blocks.ts` |
| Points de vigilance | `platform/src/lib/vigilance.ts` + `components/VigilanceGate.tsx` |
| Dossier de traçabilité | `platform/src/lib/dossier.ts` + `app/dossier/` + `api/dossier/` |
| Appel au modèle, cache et paliers | `platform/src/lib/model.ts` |
| Appel par Claude Code installé sur le poste | `platform/src/lib/claudeCode.ts` |
| Appel à un modèle local (Ollama, llama.cpp) | `platform/src/lib/localModel.ts` + `docs/MODELE-LOCAL.md` |
| Extraction des PDF projet et fiches techniques | `platform/src/lib/documents.ts` |
| Découpage par article | `platform/src/lib/sections.ts` |
| Consommation du modèle | `platform/src/lib/usage.ts` |
| Archivage des exécutions | `platform/src/lib/versions.ts` |
| Comparaison de deux versions | `platform/src/lib/diff.ts` + `history.ts` |
| Conversation par agent | `platform/src/lib/chat.ts` + `components/AgentChat.tsx` |
| Script de calcul de l'Agent 10 | `platform/src/lib/calculator.ts` |
| Script d'attribution de l'Agent 7 | `platform/src/lib/addressing.ts` |
| Script de composition de l'Agent 8 | `platform/src/lib/deliverables.ts` |
| Script d'audit de l'Agent 11 | `platform/src/lib/conformity.ts` |
| Lecture du rapport d'audit | `platform/src/lib/audit.ts` + `app/audit/` |
| Pont vers Revit, côté plateforme | `platform/src/lib/bridge.ts` + `components/RevitBridge.tsx` |
| Imports des relevés de l'extension SSI Partners | `platform/src/lib/imports.ts` (`EXTENSION_EXPORTS`) + `importFromExtension` dans `runner.ts` |
| Pont vers Revit, côté maquette | `bridge-scripts/pyrevit-extension/SSI.extension/` |
| Calcul d'implantation (sans Revit) | `…/lib/ssi_bridge/geometry.py` |
| Repères posés par le pont | `…/lib/ssi_bridge/model.py` |
| Éprouver le pont sans Revit | `bridge-scripts/tests/` |
| Sous-étapes exécutées par un script | `SCRIPTED_STEPS` dans `platform/src/lib/runner.ts` |
| Chargement des prompts + méta UI | `platform/src/lib/agents.ts` |
| Chemins vers le dossier parent | `platform/src/lib/paths.ts` |
| Personnalisation du BE | `platform/src/config/brand.ts` |
| Projets | `clients/{client}/projects/{projet}/` |
| Projets archivés | `clients/{client}/archived/{projet}/` |
| Création, édition et archivage d'un projet | `platform/src/lib/scaffold.ts` |
| Modèle de nouveau projet | `clients/_template/` |
| Données de démonstration | `platform/src/data/demo/dc-demo/` |
| README de cible d'origine | `docs/README-cible.md` |
| Mise en recette sur Windows | `docs/WINDOWS.md` |

## Conventions

- Commentaires **en français** dans les fichiers métier, **en anglais** dans les fichiers
  techniques génériques (`paths.ts`, `frontmatter.ts`).
- Nomenclature française pour le domaine SSI (espaces, zones, détecteurs, boucles),
  anglaise pour la technique (workflow, runner, component).
- Un fichier = une responsabilité. Pas de commentaire qui paraphrase le code.
- TypeScript strict, y compris `noUncheckedIndexedAccess`.
- Le préfixe des paramètres partagés Revit vient de `brand.ts` ou du `project.md` du projet.
  Ne le codez jamais en dur — ni dans la plateforme, ni dans un prompt. Les exemples des
  prompts le notent `XXX_` ; `dataSources.ts` dit au modèle par quoi le remplacer.

## Points ouverts connus

- **Les tableaux des PDF sortent ligne à ligne.** Les cases d'un tableau de zones (CCFSSI,
  partie IV) restent lisibles, mais les en-têtes de colonnes en sont séparés. Le prompt dit
  à l'agent de signaler un doute sur une valeur lue dans un tableau ; un tableau critique
  mérite d'être recopié en `.md` par le projeteur.

- La convention BIM n'atteint les agents que par `bim-convention.md`, que quelqu'un doit
  rédiger : le PDF contractuel n'est pas extrait. Tant qu'il manque, l'Agent 1 propose sans
  convention et le dit — c'est le comportement voulu, mais ce n'est pas un livrable.
- Certains agents produisent beaucoup de points de vigilance — 10 pour l'Agent 9 sur le jeu de
  démonstration. Au-delà d'une dizaine, la porte de validation risque de se cliquer au lieu de
  se lire. La section terminale ajoutée aux prompts demande de n'y mettre que ce qui engage le
  livrable ; à surveiller sur un projet réel.
- **Les équipements non adressables n'ont pas d'identité unitaire dans la chaîne.** Une buse
  d'extinction existe comme quantité dans un local (Agent 5), jamais comme repère individuel :
  seuls les équipements câblés par l'Agent 6 en reçoivent un. `deliverables.ts` les porte donc
  en lots — `equipment_ref: null`, `quantity: n` — plutôt que d'inventer des repères. C'est le
  comportement voulu, mais le tableau de codification n'est pas repère par repère sur ces
  familles-là. Si le BE en a besoin, c'est l'Agent 5 ou 6 qu'il faut faire numéroter, pas
  l'Agent 8 qu'il faut faire inventer. Le jeu de démonstration fabriquait ces repères ; il ne
  le fait plus.
- **Le troisième pied du contrôle triangulaire n'est pas calculable.** Le §14 demande de
  comparer trois quantitatifs ; celui de l'analyse de risques ne l'est pas, l'Agent 4 chiffrant
  le détecteur principal de chaque local mais laissant les équipements complémentaires en texte
  libre. `conformity.ts` compare donc plans et synoptiques, et déclare la limite. Pour obtenir
  le troisième pied, c'est le schéma de sortie de l'Agent 4 qu'il faut structurer.
- **Le pont n'a jamais tourné sur un Revit réel.** Le mécanisme de transport est éprouvé de
  bout en bout par `bridge-scripts/tests/`, et le calcul d'implantation aussi — `geometry.py`
  ne dépend d'aucune API Revit, délibérément. Le code qui **appelle** l'API Revit, lui, ne
  l'est pas, faute de poste Windows. Comptez une séance de mise au point sur une maquette
  réelle avant de considérer les neuf opérations comme acquises. Tant que `control_export`
  n'a pas tourné, trois des dix contrôles de l'Agent 11 restent `not_executed` et le dossier
  n'est pas livrable, quelle que soit la qualité du reste.
- **La spécification de l'Agent 1 n'est pas entièrement exécutable**, et le pont le démontre
  sur le jeu de démonstration. Trois manques, tous dans le schéma du prompt :
  les **filtres** portent une règle en prose (`parameter=XXX_Zone_Detection`) qui ne dit pas
  sur quelles catégories l'appliquer — un filtre Revit en exige au moins une ; les **catégories**
  des nomenclatures sont nommées en français libre, sans correspondance vers les catégories
  Revit ; les **gabarits de vue** ne sont désignés que par leur nom, alors qu'un gabarit est un
  jeu de dérogations graphiques. Le pont échoue en nommant chaque manque plutôt que de deviner.
  Pour y remédier, c'est le schéma de sortie de l'Agent 1 qu'il faut enrichir — pas le script.
- **La codification des feuilles bloque leur création.** L'Agent 1 numérote toutes les feuilles
  `XXXXX` tant que la Volume Strategy de la convention BIM ne couvre pas le lot SSI (il le
  signale lui-même en point de vigilance). Revit impose un numéro unique : le pont refuse le
  lot entier en une fois, plutôt que de laisser sept créations échouer l'une après l'autre.
- **Aucun agent ne déclare le paramètre qui porte l'`equipment_ref` dans la maquette.** Le pont
  comble le manque avec `{préfixe}Repere`, mais c'est sa convention, pas celle de la chaîne :
  si le BE en veut une autre, c'est `model.py` qu'il faut changer, pas un prompt. Côté audit,
  le rapprochement Revit ↔ Agent 7 se fait sur l'**adresse**, unique par construction
  (`addressing.ts` le contrôle) : c'est solide pour les équipements adressables, les autres
  restent hors de portée du contrôle `C-REVIT-SYNC-01`.
- **Le contour retenu pour l'implantation est la boucle extérieure du local.** Un îlot
  intérieur — noyau de circulation dans un plateau — n'est pas exclu du calcul, et un
  équipement peut donc y tomber. À vérifier à l'essai à blanc sur un plateau à noyau.
- Sans `ANTHROPIC_API_KEY`, la plateforme sert les réponses pré-écrites de DC-DEMO. Un projet
  réel sans clé affiche un message explicite plutôt que de planter.
- `platform/AGENTS.md` et `platform/CLAUDE.md` sont générés par `next dev` — ne pas les
  confondre avec ce fichier.

## Vérifier que ça marche

```bash
cd platform
npm run typecheck   # tsc --noEmit
npm test            # vitest — scaffold et actions serveur
npm run build       # l'avertissement de tracing de fichiers est attendu
npm run dev         # http://localhost:3000
```

Le pont s'éprouve sans Revit, avec un faux serveur pyRevit qui réutilise les vrais modules
livrés — seuls les appels à l'API Revit sont simulés :

```bash
python3 bridge-scripts/tests/test_job.py        # la porte d'entrée du pont
python3 bridge-scripts/tests/test_geometry.py   # le calcul d'implantation
python3 bridge-scripts/tests/fake_pyrevit.py    # puis cliquer dans la plateforme
```

Avec une `ANTHROPIC_API_KEY` renseignée, **chaque exécution d'agent est un appel facturé** —
dérouler la chaîne, c'est treize appels. Pour éprouver la plateforme sans dépenser :

```bash
SSI_DEMO_MODE=1 npm run dev
```

Les variables d'environnement du shell l'emportent sur `.env.local`, donc rien n'est à
modifier sur le disque. Le bandeau « Mode démonstration » en haut de page confirme l'état.

Sur un poste où Claude Code est installé et connecté, les agents tournent sans clé :

```bash
SSI_PROVIDER=claude-code npm run dev
```

`claudeCode.ts` lance `claude -p` sans outil, sans réglage ni serveur MCP, dans un dossier
vide : l'agent rend sa réponse comme par l'API, et la plateforme l'écrit par le runner.
Les jetons et le modèle réellement utilisé vont à `_usage.json` comme pour un appel API.

Avec `SSI_PROVIDER=local`, les agents appellent un modèle servi en local (Ollama,
llama.cpp) — voir `docs/MODELE-LOCAL.md`. **Un serveur local tronque une entrée trop longue
sans le dire** : `localModel.ts` refuse d'envoyer ce qui ne tient pas dans
`SSI_LOCAL_CONTEXT`, et refuse une réponse dont l'entrée a visiblement été coupée. Ne
retirez pas ces deux contrôles : une réponse sur une entrée tronquée a l'air complète.

En mode démonstration, la chaîne complète doit se dérouler de l'Agent 1 à l'Agent 11, qui rend
`NOT_READY` sur un écart volontaire du jeu de données (un indicateur d'action manquant dans le
synoptique SDI) — c'est la démonstration du contrôle triangulaire, pas un bug.
