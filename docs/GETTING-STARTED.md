# Prise en main — ajouter un client, un projet, et démarrer

Guide pratique pour le projeteur qui reçoit la plateforme et veut monter son premier vrai
projet. Compter 20 minutes pour la première fois, 5 minutes ensuite.

- [1. Démarrer la plateforme](#1-démarrer-la-plateforme)
- [2. L'arborescence en 30 secondes](#2-larborescence-en-30-secondes)
- [3. Ajouter un client et un projet](#3-ajouter-un-client-et-un-projet)
- [4. Où mettre quoi](#4-où-mettre-quoi)
- [5. Les PDF ne sont pas lus — à savoir absolument](#5-les-pdf-ne-sont-pas-lus--à-savoir-absolument)
- [6. Vérifier que le projet est bien pris en compte](#6-vérifier-que-le-projet-est-bien-pris-en-compte)
- [7. Dérouler la chaîne](#7-dérouler-la-chaîne)
- [8. Passer en mode réel](#8-passer-en-mode-réel)
- [9. Dépannage](#9-dépannage)
- [10. Ce qu'il ne faut pas faire](#10-ce-quil-ne-faut-pas-faire)

---

## 1. Démarrer la plateforme

Node.js 20 ou plus est requis.

```bash
cd platform
npm install
npm run dev
```

> Sur un poste Windows, la procédure complète — installation, pare-feu, pièges OneDrive et
> proxy — est dans [`docs/WINDOWS.md`](WINDOWS.md).

Ouvrez http://localhost:3000. Vous tombez sur le projet fictif **DC-DEMO**, en mode
démonstration. Rien à configurer pour l'instant : promenez-vous, cliquez sur les agents,
regardez le tableau de bord. Aucune clé API n'est nécessaire à ce stade.

Laissez ce terminal ouvert : c'est le serveur. Pour l'arrêter, `Ctrl+C`.

---

## 2. L'arborescence en 30 secondes

Trois dossiers comptent pour vous :

```
clients/          ← vos projets, un dossier par client
.claude/agents/   ← les 11 prompts d'agents (à ne toucher que pour changer une règle métier)
platform/         ← l'application, ne rien y mettre de projet
```

La règle : **un client contient des projets, un projet contient son contexte et ses sorties.**

```
clients/
└── client-exemple/              ← le client
    ├── brand.md                 ← optionnel : identité et exigences transverses du client
    └── projects/
        ├── DC-NORD-01/               ← un projet
        └── PAR15/               ← un autre projet du même client
```

---

## 3. Ajouter un client et un projet

Deux chemins mènent au même résultat. Le premier suffit dans la plupart des cas.

### Depuis l'interface

Sur la page d'accueil, dépliez **« Nouveau projet »** à côté du sélecteur.

Choisissez un client existant, ou **« — Nouveau client… »** pour en créer un. Renseignez le nom
du client, le code du projet (`DC-NORD-01`), son intitulé, et le préfixe des paramètres partagés.

Le nom du client est translittéré en nom de dossier sous vos yeux : `Hôpital Nord` devient
`clients/hopital-nord/`. Le code du projet, lui, est repris tel quel — s'il contient un espace
ou un accent, la création est refusée avec le motif, sans rien écrire.

Le formulaire copie `clients/_template/`, injecte le titre et le préfixe dans `project.md`,
écrit le `brand.md` du client s'il est nouveau, puis bascule sur le projet créé. Les `TODO` du
gabarit restent en place : ce sont vos courses. Un client qui existait déjà n'est jamais
modifié.

Passez ensuite directement à l'[étape 3](#étape-3--remplir-la-fiche-projet).

### En ligne de commande

Utile pour scripter la création de plusieurs projets, ou quand la plateforme ne tourne pas.

#### Étape 1 — créer le dossier

```bash
# macOS / Linux
mkdir -p clients/client-exemple/projects/DC-NORD-01
cp -R clients/_template/. clients/client-exemple/projects/DC-NORD-01/
rm clients/client-exemple/projects/DC-NORD-01/README.md
```

```powershell
# Windows — PowerShell
New-Item -ItemType Directory -Force clients\client-exemple\projects
Copy-Item -Recurse clients\_template clients\client-exemple\projects\DC-NORD-01
Remove-Item clients\client-exemple\projects\DC-NORD-01\README.md
```

La première commande crée le client et le projet d'un coup. La deuxième copie le modèle
vide (le `/.` final est important : il copie aussi les fichiers cachés). La troisième
supprime le mode d'emploi du modèle, qui n'a rien à faire dans un projet.

> **Noms de dossiers : lettres, chiffres, tiret, point, souligné uniquement.**
> Pas d'espace, pas d'accent. `chr-lyon` et `HOP-URG-2026` passent ; `CHR Lyon` et
> `Hôpital Urgences` sont rejetés. Le nom lisible du client et du projet se met dans les
> fichiers markdown, pas dans le nom de dossier.

#### Étape 2 — nommer le client (optionnel mais recommandé)

Créez `clients/client-exemple/brand.md` dans votre éditeur, encodé en UTF-8 :

```markdown
# Client Exemple

## Exigences transverses
- Livrables au format Revit 2024, publication PDF indice C01 minimum
- Indices de révision gérés sur ACC
```

Le titre de premier niveau (`# Client Exemple`) devient le libellé du client dans le
sélecteur de projet. Sans ce fichier, c'est le nom du dossier qui s'affiche
(`client-exemple`).

#### Étape 3 — remplir la fiche projet

Éditez `clients/client-exemple/projects/DC-NORD-01/project.md`. C'est **le fichier le plus
important** : tous les agents le lisent, en entier, à chaque exécution.

Le modèle est prérempli de `TODO`. Remplacez-les. Ce qui reste en `TODO` sera traité par les
agents comme une donnée manquante — ils le signaleront plutôt que de l'inventer, ce qui est
le comportement voulu, mais vous perdez en qualité de proposition.

Trois lignes méritent une attention particulière :

- **Le titre de premier niveau** (`# DC-NORD-01 — Data Center Nord`) devient le nom du projet
  affiché dans l'interface.
- **`## Préfixe paramètres partagés : XXX_`** surcharge, pour ce projet uniquement, la
  valeur par défaut de `platform/src/config/brand.ts`. Mettez le code de l'entreprise
  responsable du lot SSI, selon la convention BIM du projet.
- **`## Phasage`** conditionne le découpage des boucles de câblage : une boucle ne peut pas
  traverser deux phases.

#### Étape 4 — rechargez la page

Aucun redémarrage nécessaire. Rechargez http://localhost:3000 et sélectionnez le nouveau
projet dans le sélecteur en haut à droite.

**Un projet minimal, c'est un `project.md` et rien d'autre.** Les dossiers de sortie se
créent tout seuls à la première exécution d'agent. Vous pouvez compléter le contexte au fur
et à mesure.

### Retirer un projet du périmètre

Dépliez **« Archiver ce projet »** sous « Modifier ce projet », saisissez le code du projet
pour confirmer, et indiquez le motif si vous voulez le retrouver plus tard.

Le dossier part dans `clients/{client}/archived/{projet}/`. Le projet quitte le sélecteur,
et **rien n'est supprimé** : sorties d'agents, journaux de validation, rapports d'audit de
l'Agent 11 et pièces contractuelles partent avec lui. Un `ARCHIVE.md` est déposé dans le
dossier déplacé, qui dit quand, pourquoi, et d'où il vient.

Il n'y a pas de bouton de suppression définitive, et c'est voulu : ces artefacts sont ceux
d'un livrable signé, ils n'ont pas à disparaître sur un clic. Si vous devez vraiment purger
un projet, supprimez son dossier archivé à la main, en connaissance de cause.

Pour le remettre en service, redéplacez son dossier dans `clients/{client}/projects/` et
supprimez son `ARCHIVE.md`. Il reparaît au rechargement — aucun redémarrage nécessaire.

Archiver le dernier projet d'un client fait disparaître le client de l'interface : le
sélecteur n'affiche que les clients qui ont au moins un projet. Son dossier et son `brand.md`
restent sur le disque, prêts pour le projet suivant.

---

## 4. Où mettre quoi

Tout se met à la racine du dossier projet, avec **exactement ces noms de fichiers** :

```
clients/client-exemple/projects/DC-NORD-01/
├── project.md                  ← fiche projet          (tous les agents)
├── bim-convention.pdf          ← convention BIM        (Agent 1)
├── cctp.pdf                    ← CCTP                  (Agents 4, 5, 6, 10)
├── ccfssi.pdf                  ← CCFSSI                (Agents 3, 4, 5)
├── constructor-rules.md        ← règles constructeur   (Agent 7)
├── deliverables-list.json      ← liste des livrables   (Agents 1 et 8)
├── constructor-datasheets/     ← fiches techniques     (Agent 10)
│   ├── chubb-mxpro5.md
│   └── vesda-vep-a10.md
└── outputs/                    ← produit par la plateforme, ne rien y mettre à la main
```

Les noms sont figés : la plateforme cherche `cctp.pdf`, pas `CCTP_DC-NORD-01_indiceC.pdf`.
Renommez vos fichiers en les déposant.

| Fichier | Qui le lit | Ce qui se passe sans lui |
|---|---|---|
| `project.md` | tous | type d'établissement, phasage et bâtiments inconnus ; propositions génériques |
| `bim-convention.pdf` | Agent 1 | pas de règle de nommage ni d'abréviation de niveau |
| `cctp.pdf` | Agents 4, 5, 6, 10 | propositions fondées sur les seules règles générales, toutes « à valider » |
| `ccfssi.pdf` | Agents 3, 4, 5 | pas de prescription fonctionnelle projet |
| `constructor-rules.md` | Agent 7 | **l'Agent 7 refuse de démarrer** |
| `deliverables-list.json` | Agents 1 et 8 | aucun contenant à créer ni à peupler |
| `constructor-datasheets/` | Agent 10 | **l'Agent 10 refuse de démarrer** |

Les deux refus sont délibérés : l'Agent 7 n'invente pas un format d'adresse constructeur, et
l'Agent 10 n'invente pas une consommation en milliampères.

### `constructor-rules.md`

À remplir en début de projet, à partir de la documentation du constructeur retenu. Le modèle
liste les rubriques attendues : format d'adresse, limites par boucle, plages réservées,
cadence d'incrémentation, contraintes spécifiques.

La rubrique qui piège le plus souvent : **« les têtes d'aspiration comptent pour combien de
points de charge sur la boucle ? »** Certaines gammes en comptent 4. Si vous laissez 1 par
défaut, la charge des boucles est sous-estimée et l'erreur ne se voit qu'à la mise en service.

### `deliverables-list.json`

La liste des plans, nomenclatures et tableaux attendus. Le README de cible parlait d'un
`.xlsx` ; ce prototype lit du JSON pour éviter une dépendance de parsing Excel. Exportez
votre tableur vers ce format — la structure est dans le modèle.

L'Agent 1 crée un contenant vide par entrée de cette liste, et **rien d'autre** : il ne crée
jamais de feuille par anticipation. L'Agent 8 les peuple ensuite. Une feuille oubliée ici est
une feuille qui n'existera pas dans la maquette.

### `constructor-datasheets/`

Un fichier par référence produit, en `.md` de préférence. Ce que l'Agent 10 y cherche : le
courant de veille et le courant d'alarme de chaque référence, plus la gamme d'AES disponible
avec les capacités en Ah. Un tableau markdown suffit — voyez
`clients/dc-demo/projects/DC-DEMO/constructor-datasheets/consommations-demo.md` pour le
format.

Chaque valeur doit porter sa source (référence de la fiche et version) : c'est ce qui rend le
bilan de puissance auditable ligne par ligne.

---

## 5. Les PDF ne sont pas lus — à savoir absolument

**Le contenu des PDF n'est pas transmis aux agents.** La plateforme détecte leur présence,
mais n'en extrait pas le texte : seuls les fichiers `.md`, `.json` et `.txt` sont lus.

Concrètement, un agent qui reçoit `cctp.pdf` voit :

> ### CCTP (cctp.pdf) — présent, format binaire non extrait

Il sait que le document existe, il ne sait pas ce qu'il contient.

**Le contournement, aujourd'hui :** recopiez les prescriptions qui comptent dans une section
dédiée de `project.md`, qui est lu intégralement. Vous n'avez pas besoin de tout recopier —
seulement ce qui change une décision d'agent :

```markdown
## Prescriptions CCTP applicables

Extraits du CCTP indice C, articles utiles au lot SSI :

- §4.2 — une zone de détection par salle informatique, pas de regroupement autorisé
- §5.1 — extinction gaz sur les 20 salles IT, agent NOVEC 1230
- §7.2 — câble CR1 1p9/10 blindé pour tous les réseaux SSI
- §8.4 — déclencheurs manuels à 1,20 m (et non 1,30 m)
- §12.4 — autonomie AES 24 h en veille (site classé critique)
```

Ces cinq lignes valent mieux qu'un PDF de 300 pages que personne ne lit. Elles suffisent à
faire basculer les Agents 3, 4, 5, 6 et 10 sur les bonnes valeurs, et l'écart au standard
(les 1,20 m au lieu de 1,30 m) apparaîtra dans la justification de l'Agent 5.

Déposez quand même les PDF : ils font partie du dossier projet, et l'extraction automatique
est une évolution prévue.

---

## 6. Vérifier que le projet est bien pris en compte

Rechargez la page d'accueil. Vous devez voir :

1. Votre projet dans le **sélecteur en haut à droite**, sous le nom de son client.
2. Le **titre du projet** repris de votre `project.md`.
3. Le **préfixe des paramètres partagés** affiché sous le titre — vérifiez que c'est bien le
   vôtre et non celui de `brand.ts` par défaut.
4. Le panneau **« Contexte projet »** en bas, avec un ✅ par document trouvé et un ⚠️ par
   document manquant.

Le panneau de contexte est votre liste de courses : tant qu'il reste des ⚠️ sur des documents
que vous comptez fournir, la chaîne travaillera avec moins d'information.

---

## 7. Dérouler la chaîne

Les agents s'enchaînent dans un ordre imposé. Le tableau de bord montre en permanence qui est
prêt, qui attend, qui est validé.

Pour chaque agent, le parcours est le même :

1. **Ouvrez l'agent** depuis le tableau de bord.
2. **Lancez-le** — bouton « Lancer l'agent » (ou « Simuler une exécution » en mode
   démonstration).
3. **Relisez le JSON produit** dans le panneau « Sorties », et surtout les `warnings` : c'est
   là que l'agent signale ce qu'il n'a pas pu déduire.
4. **Discutez si besoin** dans le panneau de conversation : « pourquoi de la détection
   thermique ici ? », « refais le zoning avec une ZD par compartiment coupe-feu ». Une réponse
   contenant du JSON réécrit les fichiers de sortie.
5. **Validez** — le bouton fait passer `ready_for_next_agent` à `true` et débloque l'aval.

Un agent relancé ou modifié depuis le chat **repasse en « à valider »** : ce que vous n'avez
pas relu n'est jamais considéré comme validé.

Deux agents ont un point d'arrêt interne :

- **Agent 6 (câblage)** — phase A propose 2 à 4 scénarios topologiques chiffrés ; vous
  choisissez, puis phase B développe la spécification complète du scénario retenu.
- **Agent 10 (calculs)** — passe 1 structure le calcul, passe 2 exécute l'arithmétique via un
  script et injecte les résultats. L'agent ne fait jamais les sommes lui-même.

L'**Agent 11** clôt la chaîne par une décision binaire `READY` / `NOT_READY`, avec un plan de
correction qui pointe vers l'agent à relancer. Il ne corrige rien : c'est vous qui pilotez.

### Si vous devez court-circuiter la chaîne

Sur un agent bloqué, dépliez « Court-circuiter la chaîne » et saisissez un motif. Le
contournement est enregistré dans le journal du projet avec votre motif — c'est fait pour du
debug ou une reprise après incident, pas pour gagner du temps.

---

## 8. Passer en mode réel

Sans clé API, les agents servent des réponses pré-écrites sur DC-DEMO uniquement. Sur votre
projet, ils vous diront qu'il n'y a pas de réponse pré-écrite : c'est normal.

```bash
cd platform
cp .env.example .env.local            # macOS / Linux
Copy-Item .env.example .env.local     # Windows — PowerShell
```

Puis renseignez `ANTHROPIC_API_KEY` dans **`.env.local`** ([console
Anthropic](https://console.anthropic.com/settings/keys)) et redémarrez le serveur.

> ⚠️ **Mettez la clé dans `.env.local`, jamais dans `.env.example`.** Le premier est ignoré
> par git, le second est le gabarit destiné à être partagé. Une clé dans `.env.example` finit
> dans le dépôt.

---

## 9. Dépannage

**Mon projet n'apparaît pas dans le sélecteur.**
Trois causes, dans l'ordre de fréquence : le dossier n'est pas sous
`clients/{client}/projects/{projet}/` (le niveau `projects/` est obligatoire) ; le nom du
client ou du projet contient un espace ou un accent ; un client sans aucun projet est masqué.

**Le titre affiché est le nom du dossier.**
Il manque le titre de premier niveau (`# …`) dans `project.md`, ou dans `brand.md` pour le
client.

**Le préfixe affiché n'est pas le mien.**
La ligne doit ressembler à `## Préfixe paramètres partagés : EQU_`, avec les deux-points, et
le préfixe en lettres, chiffres et soulignés uniquement.

**Un document est en ⚠️ alors que le fichier est là.**
Le nom ne correspond pas exactement (`cctp.pdf`, en minuscules), ou le fichier est vide.

**L'Agent 7 ou l'Agent 10 refuse de démarrer.**
C'est prévu : il manque `constructor-rules.md` pour le 7, une fiche technique dans
`constructor-datasheets/` pour le 10. Ils ne fabriquent pas ces données.

**Un agent reste bloqué alors que l'amont semble fait.**
Produire n'est pas valider. Regardez le tableau de bord : un agent « À valider » ne débloque
rien tant que vous n'avez pas cliqué sur « Valider ».

**Je veux repartir de zéro sur un agent.**
Bouton « Réinitialiser » sur sa page : les sorties sont supprimées, le journal et la
conversation sont conservés.

---

## 10. Ce qu'il ne faut pas faire

**Ne modifiez pas les fichiers de `outputs/` à la main.** Ils sont produits par les agents et
consommés par les scripts Dynamo. Pour changer un contenu, relancez l'agent ou demandez-lui la
correction dans le chat : la modification est alors tracée.

**Ne touchez pas aux `_status.json` ni aux `_chat.json`.** Ce sont l'audit trail du projet :
qui a validé quoi, quand, avec quels contournements. Sur un livrable signé, c'est ce qui
prouve que la chaîne a été respectée.

**Ne mettez pas de documents projet dans `platform/`.** L'application y est, vos données non.

**Ne partagez pas le dépôt sans vérifier le `.gitignore`.** Les CCTP, CCFSSI et fiches
techniques constructeur sont typiquement confidentiels. Le `.gitignore` de la racine contient
des règles prêtes à décommenter pour les exclure.

---

## Pour aller plus loin

- [`README.md`](../README.md) — architecture, chaîne de dépendances, écarts d'implémentation
- [`clients/_template/README.md`](../clients/_template/README.md) — mode d'emploi du modèle de projet
- [`CLAUDE.md`](../CLAUDE.md) — mémo technique pour les sessions Claude Code
- [`bridge-scripts/README.md`](../bridge-scripts/README.md) — le pont vers Revit, à développer
