# SSI BIM Factory — plateforme multi-agent

Une chaîne d'agents IA spécialisés (11 agents, de la préparation de maquette au contrôle qualité final) pour automatiser la production des livrables SSI dans Autodesk Revit. Chaque agent a son prompt, ses règles métier et son dossier de spécifications JSON, consommées ensuite par un pont pyRevit qui exécute le travail dans Revit.

La plateforme tourne **sans aucune clé API** : elle démarre en mode démonstration avec un projet fictif inspiré du modèle Data Center. Branchez vos clés quand vous voulez passer au réel.

---

## Démarrage en 2 minutes

```bash
cd platform
npm install
npm run dev
```

Ouvrez http://localhost:3000. En mode démonstration, les agents servent des réponses pré-écrites sur un projet fictif « DC-DEMO » (petit data center à 2 salles serveurs, 12 espaces, 64 équipements).

> **Vous démarrez votre premier vrai projet ?** Suivez le guide pas à pas :
> **[docs/GETTING-STARTED.md](docs/GETTING-STARTED.md)** — ajouter un client, où déposer
> chaque document, dérouler la chaîne, dépannage.

---

## Passer au réel

### 1. Faites-la vôtre

Éditez **[`platform/src/config/brand.ts`](platform/src/config/brand.ts)**. C'est le seul fichier à toucher pour remplacer la démonstration par vos éléments : nom du BE, cartouche des livrables, préfixe des paramètres partagés Revit (le code de votre entreprise, qu'un projet peut surcharger), et surtout `companyContext` — le texte injecté dans les prompts qui décrit votre méthode, vos habitudes, vos constructeurs préférés.

Aucun nom de client, de projet ou de préfixe n'est codé en dur ailleurs — ni dans le code de la plateforme, ni dans les prompts des agents, dont les exemples notent le préfixe `XXX_`.

### 2. Donnez-lui un cerveau

```bash
cd platform
cp .env.example .env.local
```

Renseignez `ANTHROPIC_API_KEY` ([console Anthropic](https://console.anthropic.com/settings/keys)). C'est la seule clé qui change vraiment l'expérience : sans elle les agents récitent, avec elle ils raisonnent.

### 3. Créez votre premier client et projet

Dépliez **« Nouveau projet »** à côté du sélecteur, sur la page d'accueil : client existant ou
nouveau, code, intitulé, préfixe. Le formulaire copie le modèle et bascule sur le projet créé.

Pour sortir un projet du périmètre, **« Archiver ce projet »** déplace son dossier dans
`clients/{client}/archived/` après confirmation du code projet. Rien n'est supprimé : les
journaux de validation et les pièces contractuelles partent avec lui. Redéplacer le dossier
le remet en service.

En ligne de commande, pour scripter ou quand la plateforme ne tourne pas :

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

Éditez ensuite les fichiers de contexte du projet (voir « Contexte projet » plus bas). La plateforme détecte automatiquement les nouveaux projets au prochain rechargement.

---

## Comment c'est organisé

```
.
├── .claude/agents/                      # Les prompts des 11 agents SSI — le cœur du système
│   ├── agent1-preparation-maquette.md
│   ├── agent2-creation-espaces.md
│   ├── agent3-zoning.md
│   ├── agent4-analyse-risques.md
│   ├── agent5-implantation.md
│   ├── agent6-cablage.md
│   ├── agent7-adressage.md
│   ├── agent8-livrables.md
│   ├── agent9-synoptiques.md
│   ├── agent10-calculs.md
│   └── agent11-controle-qualite.md
│
├── agents-source/                       # Copie de référence des prompts, telle que livrée
│
├── clients/                             # Un dossier par client, sous-dossiers par projet
│   ├── _template/                       # Modèle vide pour démarrer un nouveau projet
│   └── dc-demo/
│       ├── brand.md                     # Charte client (identité, exigences transverses)
│       ├── archived/                    # Projets sortis du périmètre, rien n'y est supprimé
│       └── projects/
│           └── DC-DEMO/                 # Projet fictif de démonstration
│               ├── project.md           # Fiche projet (type, phases, contraintes)
│               ├── constructor-rules.md # Règles constructeur retenu
│               ├── deliverables-list.json
│               ├── constructor-datasheets/  # Fiches techniques équipements
│               └── outputs/             # Livrables JSON par agent (voir plus bas)
│
├── platform/                            # L'application Next.js
│   └── src/
│       ├── config/brand.ts              # ← COMMENCEZ ICI
│       ├── data/demo/                   # Données de démonstration (projet DC-DEMO fictif)
│       ├── lib/agents.ts                # Charge les prompts depuis .claude/agents/
│       ├── lib/paths.ts                 # Câblage vers dossiers clients/ et outputs/
│       ├── lib/workflow.ts              # Enforce la chaîne séquentielle Agent 1 → 11
│       ├── lib/calculator.ts            # Script de calcul aval de l'Agent 10
│       ├── lib/addressing.ts            # Script d'attribution aval de l'Agent 7
│       ├── lib/deliverables.ts          # Script de composition aval de l'Agent 8
│       ├── lib/conformity.ts            # Script d'audit amont de l'Agent 11
│       └── lib/runner.ts                # Exécution des agents et journal de validation
│
├── bridge-scripts/                      # Le pont vers Revit
│   ├── pyrevit-extension/               # Extension pyRevit : routes, Agent 1, export de contrôle
│   └── tests/                           # Éprouver le pont sans Revit
│
└── shared-libraries/                    # Ressources réutilisées d'un projet à l'autre
    ├── revit-families/                  # Familles SSI par constructeur
    ├── legend-templates/                # Légendes standards par thème
    └── standards/                       # Normes et réglementations de référence
```

### Structure des livrables par projet

Chaque projet a son dossier `outputs/` organisé **par agent**, dans l'ordre de la chaîne :

```
clients/dc-demo/projects/DC-DEMO/outputs/
├── 01-preparation-maquette/       # Sortie Agent 1
│   ├── project_tree.json
│   ├── views.json
│   ├── sheets.json
│   ├── schedules.json
│   ├── _status.json               # Drapeau de validation + journal (écrit par la plateforme)
│   └── _chat.json                 # Conversation projeteur ↔ agent
├── 02-espaces/                    # Sortie Agent 2
│   └── spaces.json
├── 03-zoning/                     # Sortie Agent 3
│   ├── zones.json
│   └── space_zone_mapping.json
├── 04-analyse-risques/            # Sortie Agent 4
│   └── risk_analysis.json
├── 05-implantation/               # Sortie Agent 5
│   ├── placement_specifications.json
│   └── family_mapping.json
├── 06-cablage/                    # Sortie Agent 6
│   ├── topology_scenarios.json    # Phase A
│   └── networks.json              # Phase B (après choix scénario)
├── 07-adressage/
│   └── addressing.json
├── 08-livrables/
│   ├── sheets_populated.json
│   ├── schedules_populated.json
│   ├── codification_tables.json
│   └── quantitatives.json
├── 09-synoptiques/
│   └── synoptics.json
├── 10-calculs/
│   ├── power_balance_smsi.json
│   ├── aes_dimensioning.json
│   ├── calculation_results.json   # Trace du script de calcul (passe 2)
│   ├── aspire_exports/            # Un fichier JSON par réseau d'aspiration
│   └── technical_notes/           # Notes en markdown
└── 11-controle-qualite/
    ├── audit_findings.json        # Constats du script d'audit (passe 1)
    ├── audit_report.json          # Rapport et plan de correction (passe 2)
    ├── audit_reports/             # Un rapport par exécution, horodaté
    └── correction_plans/
```

**Chaque agent consomme les sorties des précédents et écrit uniquement dans son propre sous-dossier.** Pas de collision, pas d'ambiguïté sur qui a produit quoi.

**L'application lit le dossier parent.** [`platform/src/lib/paths.ts`](platform/src/lib/paths.ts) remonte d'un cran pour trouver `clients/`, `.claude/agents/` etc. Gardez cette structure : déplacer `platform/` ailleurs casse le chargement des agents et des livrables (ou renseignez `SSI_REPO_ROOT`).

---

## Chaîne séquentielle imposée

À la différence du template marketing où les agents sont des outils librement mobilisables, la SSI BIM Factory **impose l'ordre de la chaîne**. Un agent ne peut être lancé que si les sorties des agents amont sont validées.

L'interface affiche un tableau de bord d'avancement par projet :

```
Projet DC-DEMO (Data Center de démonstration)
─────────────────────────────────────────────────
  ✅ Agent 1 — Préparation maquette      [validé le 10/08/2026]
  ✅ Agent 2 — Espaces (12)              [validé le 10/08/2026]
  ✅ Agent 3 — Zoning (12 ZD, 2 ZMS)     [validé le 10/08/2026]
  🔄 Agent 4 — Analyse de risques        [sortie produite, à valider]
  ⏸ Agent 5 — Implantation               [bloqué : attend Agent 4]
  ⏸ Agent 6 — Câblage                    [bloqué]
  ...
```

Les agents « bloqués » ne sont pas lançables tant que leurs dépendances ne sont pas résolues. C'est géré par [`platform/src/lib/workflow.ts`](platform/src/lib/workflow.ts) qui lit le drapeau `ready_for_next_agent` de chaque sortie.

**Les dépendances forment un graphe, pas un rail.** Elles sont lues dans le champ `depends_on` des prompts, jamais codées en dur dans la plateforme. Conséquence pratique : les Agents 8, 9 et 10 se débloquent **ensemble** dès l'Agent 7 validé, et peuvent être traités dans l'ordre qui arrange le projeteur. Le tableau de bord les affiche dans l'ordre 1 → 11 pour la lisibilité.

Un projeteur peut **court-circuiter cette règle** pour du debug ou de la reprise en cas d'exception. Le contournement exige un motif écrit et est journalisé dans l'audit trail du projet.

---

## Contexte projet — les fichiers à remplir

Chaque projet a un dossier de contexte que les agents lisent au démarrage. Le template `clients/_template/` fournit les fichiers vides à copier.

| Fichier | Qui le lit | Sans lui |
|---|---|---|
| `project.md` | tous les agents | type d'établissement, phasage et bâtiments inconnus |
| `bim-convention.md` | Agent 1 | pas de règle de nommage ni d'abréviation de niveau |
| `bim-convention.pdf` | personne — sa présence est constatée | rien : c'est l'extrait `.md` qui est lu |
| `cctp.pdf` | Agents 4, 5, 6, 10 | les propositions reposent sur les seules règles générales |
| `ccfssi.pdf` | Agents 3, 4, 5 | pas de prescription fonctionnelle projet |
| `constructor-rules.md` | Agent 7 | **l'Agent 7 refuse de démarrer** |
| `deliverables-list.json` | Agents 1 et 8 | aucun contenant à créer ni à peupler |
| `constructor-datasheets/` | Agent 10 | **l'Agent 10 refuse de démarrer** |

Le CCTP, le CCFSSI et les fiches techniques sont **transmis en texte** aux agents qui les lisent, découpés par article : chaque passage porte sa référence (`[CCTP art. 2.1.3, p. 12]`), que l'agent peut citer dans un point de vigilance. Les fiches au format `.pdf`, `.md`, `.txt`, `.json` ou `.csv` sont lues ; un autre format (`.xlsx`) est signalé à l'agent comme non lu. Un PDF scanné, sans texte, est signalé comme tel — jamais transmis vide en silence.

Le préfixe des paramètres partagés est une donnée de contexte projet : déclarez `Préfixe paramètres partagés : XXX_` dans `project.md` pour surcharger la valeur par défaut de `brand.ts` sur ce projet.

---

## Modifier les agents

Chaque agent est un fichier markdown dans [`.claude/agents/`](.claude/agents/) :

```markdown
---
name: Agent 4 — Analyse de risques
description: Produit une fiche d'analyse par local avec proposition technique argumentée
model: opus
tools: Read, Write
depends_on: [agent2-creation-espaces, agent3-zoning]
reads: [cctp, ccfssi]
produces: outputs/04-analyse-risques/
---

<le system prompt complet>
```

Le champ `depends_on` déclare les agents amont ; `reads` les documents du projet transmis en texte à l'agent (`cctp`, `ccfssi`, `datasheets`) ; `produces` déclare le dossier de sortie. Ces méta-données sont lues par le moteur de workflow pour enforcer la chaîne.

Éditez le corps du fichier pour changer le comportement de l'agent — les prompts sont relus à chaque requête, pas besoin de redémarrer. Utile pour ajuster une règle métier en cours de projet.

Ajouter un nouvel agent (par exemple un Agent 12 « génération DOE ») demande aussi de le déclarer dans [`platform/src/lib/agents.ts`](platform/src/lib/agents.ts) (`ACTIVE_SLUGS`, `PRETTY_NAMES`, `ROLES`, `AGENT_UI`) et de le positionner dans la chaîne via le `depends_on` des agents qui le consomment.

---

## Converser avec un agent

Chaque page d'agent porte un panneau de conversation. Le projeteur peut interroger l'agent sur ses hypothèses, contester une règle, ou lui demander de reprendre son travail :

> « Refais le zoning avec une ZD par compartiment coupe-feu, pas une par local. »

**Une réponse qui contient un bloc JSON écrit les fichiers de sortie**, exactement comme le bouton « Lancer » : mêmes fichiers, même remise de `ready_for_next_agent` à `false`, même entrée au journal. Ce que vous n'avez pas relu n'est jamais considéré comme validé, qu'il vienne d'un bouton ou d'une phrase.

La conversation est stockée dans `_chat.json`, à côté du `_status.json` du dossier de sortie : l'échange qui a conduit à une spécification fait partie de la traçabilité du projet. Elle survit à une réinitialisation de l'agent, et le bouton « Effacer la conversation » est le seul moyen de la supprimer.

L'agent reçoit à chaque tour le contexte projet et les sorties amont validées dans son prompt système ; seul l'historique de la conversation circule dans les messages.

**En mode démonstration**, l'agent répond qu'il ne raisonne pas et rappelle son rôle, ses dépendances et son état. Si le message contient un verbe de production (« lance », « refais », « régénère »…), il sert sa sortie pré-écrite — et l'écrit réellement. Un agent dont les dépendances ne sont pas validées refuse de produire depuis le chat comme depuis le bouton. La détection d'intention est une simple liste de verbes : le mode démonstration ne simule jamais une compréhension qu'il n'a pas.

---

## Interaction avec Revit — le pont pyRevit

Les agents ne parlent pas directement à Revit. Chaque sortie JSON est consommée par un script pyRevit qui exécute le travail dans la maquette :

```
Agent LLM → JSON dans outputs/{agent}/ → pont pyRevit → maquette Revit
                                       ↘ rapport d'exécution → journal du projet
```

Le pont est un **serveur de routes pyRevit tournant à l'intérieur de Revit** — le seul endroit d'où l'on peut ouvrir une transaction. La plateforme appelle `127.0.0.1:48884` ; elle ne sort jamais du poste, faute d'authentification. Installation et protocole : [`bridge-scripts/`](bridge-scripts/).

La requête ne transporte pas les JSON mais leur **chemin et leur empreinte SHA-256**. Le script relit les fichiers et refuse de démarrer si l'empreinte a changé depuis l'affichage de la page. Sur un livrable signé, « le script a tourné » ne vaut rien sans « sur ces octets-là ».

Le workflow standard :
1. L'agent produit son JSON dans `outputs/{agent}/`.
2. Le projeteur tranche les points de vigilance et valide depuis l'interface.
3. **Essai à blanc** — tout est résolu et vérifié, rien n'est écrit. C'est le premier clic.
4. **Exécution** — la transaction s'ouvre. Le rapport distingue ce qui a été créé, ce qui existait déjà et ce qui a échoué, avec les motifs. Il est journalisé au dossier de traçabilité.

Onze opérations couvrent les onze agents : préparation de la maquette, création des espaces, zonage, publication de l'analyse de risques, implantation, câblage, adressage, renseignement des livrables, tracé des synoptiques, publication des données électriques, et deux exports en lecture seule.

Deux d'entre elles sont d'une autre nature. Les Agents 4 et 10 produisent des **études** : rien dans leurs sorties ne désigne un objet Revit à créer, et la chaîne fonctionne sans qu'elles atteignent la maquette. Leurs opérations *publient* — l'analyse de risques sur les espaces, pour colorier un plan par sensibilité de détection ; les consommations unitaires sur les **types de famille**, pour qu'une nomenclature Revit recompose le bilan de puissance depuis les équipements réellement posés. Ce sont les seules qui écrivent dans des paramètres inventés par le pont ; c'est la contrepartie, et elle est documentée.

Deux opérations vont dans l'autre sens — elles rapportent la maquette aux agents. `export_cable_paths` alimente l'Agent 6, qui refuse de démarrer sans l'inventaire des cheminements existants ; `control_export` alimente l'Agent 11.

Trois opérations se suivent obligatoirement, parce qu'elles se passent une identité : la création des espaces pose le repère de local, l'implantation s'en sert pour savoir où poser, le câblage pose le repère d'équipement, et l'adressage s'en sert pour savoir où écrire l'adresse. C'est ce chaînage qui rend la maquette reprenable d'une exécution à l'autre.

Les scripts **n'interprètent rien** : une donnée manquante est une erreur, jamais une valeur par défaut. Le pont ne crée pas un gabarit de vue dont il n'a que le nom, ne pose pas un espace là où aucun local d'architecte ne correspond, ne concatène pas deux zones dans un paramètre qui n'en porte qu'une, et n'ajuste jamais une quantité d'équipements — un écartement dépassé est signalé, décider du nombre de détecteurs relève de l'analyse de risques. Ces refus disent précisément ce qu'il manque aux spécifications pour être exécutables ; ils sont listés dans [`bridge-scripts/`](bridge-scripts/).

Le pont s'éprouve **sans Revit** : `bridge-scripts/tests/fake_pyrevit.py` rejoue le contrat en réutilisant les vrais modules livrés, avec quatre scénarios (maquette conforme, maquette divergente, script menteur, Revit sans document ouvert). Le calcul d'implantation — grille dans un local en L, retrait des murs, position près d'une porte — se vérifie seul : `geometry.py` ne dépend d'aucune API Revit, délibérément. Le code qui **appelle** l'API Revit, lui, n'a pas encore tourné sur un poste réel.

---

## Bon à savoir

**Les données de démonstration sont entièrement fictives.** Le projet DC-DEMO, ses locaux, ses équipements, ses adresses et ses consommations sont inventés.

**Les Agents 7, 8 et 10 ne calculent rien eux-mêmes.** C'est délibéré : sur des dizaines ou centaines d'équipements, le risque d'erreur silencieuse d'un LLM est inacceptable pour un livrable d'ingénierie signé. Chacun travaille en deux passes — l'agent produit une spécification où chaque résultat porte le marqueur `computed_by_downstream_script`, un script la déroule et rend une trace.

L'Agent 10 structure le bilan de puissance ; [`calculator.ts`](platform/src/lib/calculator.ts) exécute les sommes. L'Agent 7 traduit les règles constructeur en plan d'adressage ; [`addressing.ts`](platform/src/lib/addressing.ts) attribue les adresses et contrôle l'unicité, les plages réservées, les limites et le format. L'Agent 8 décide ce que porte chaque livrable et déclare un sélecteur par livrable ; [`deliverables.ts`](platform/src/lib/deliverables.ts) reconstitue l'inventaire, remplit les tableaux et exécute le contrôle croisé du §14 — celui que l'agent se délivrait jusque-là à lui-même.

Entre les deux passes, le projeteur relit ce que l'agent a interprété — une limite mal lue ou un sélecteur mal posé s'y corrige en une ligne ; une fois les chiffres produits, l'erreur a contaminé tout le livrable.

**L'Agent 11 inverse cet ordre.** Les contrôles du §14 ne se déclarent pas, ils sont fixés par le cahier des charges : [`conformity.ts`](platform/src/lib/conformity.ts) les exécute d'abord, l'agent lit les constats et rédige ensuite le rapport et le plan de correction. Trois contrôles exigent l'export de la maquette Revit, que le pont produit désormais, mais qui reste à obtenir sur chaque projet : sans lui ils ressortent `not_executed`, jamais `passed`. Un contrôle qu'on n'a pas pu faire n'est pas un contrôle réussi.

**L'Agent 11 (contrôle qualité) ne modifie rien.** Il constate et pointe vers l'agent à relancer. Le projeteur pilote les corrections.

**Chaque validation projeteur est journalisée.** Sur chaque dossier de sortie, un `_status.json` trace qui a validé quoi, quand, avec quels contournements. Ces logs sont l'audit trail du projet — indispensable pour un livrable signé. Ne les éditez pas à la main.

**`npm run build` émet un avertissement de tracing de fichiers.** Il est attendu : la plateforme lit délibérément le dossier parent à l'exécution, ce que l'analyse statique de Next.js ne peut pas borner.

**Si vous publiez ce dossier après y avoir mis vos données** : vérifiez le `.gitignore`, et pensez aux archives. Les documents CCTP/CCFSSI et les fiches techniques constructeur sont typiquement confidentiels.

---

## Écarts avec le README de cible

Ce prototype diffère sur quelques points de [`docs/README-cible.md`](docs/README-cible.md). Chacun est un choix d'implémentation assumé :

| Point | Cible | Réalisé | Pourquoi |
|---|---|---|---|
| Liste des livrables | `deliverables-list.xlsx` | `deliverables-list.json` | évite une dépendance de parsing Excel sur un prototype ; exportez votre tableur vers ce format |
| Drapeau de validation | dans le JSON de l'agent | `_status.json` par dossier de sortie | un agent produit parfois plusieurs fichiers (1, 8, 10) ; le dossier a besoin d'un état unique et les JSON restent tels que le pont les consommera. Repli automatique sur `qa_report.ready_for_next_agent` si le fichier de statut est absent |
| Traçabilité des validations | `validation-status.json` dans 04 | `_status.json` dans **chaque** dossier | l'audit trail vaut pour tous les agents, pas seulement l'analyse de risques |
| Ordre de la chaîne | « Agent 1 → 11 » | graphe de dépendances réel | c'est ce que `depends_on` encode ; les Agents 8, 9 et 10 sont parallélisables |
| Tailwind | `tailwind.config.ts` | configuration CSS-first dans `globals.css` | Tailwind 4 se configure dans le CSS ; un fichier de config serait ignoré |
| Export PDF | Puppeteer | non installé | évolution future, la dépendance n'est pas ajoutée tant qu'elle n'est pas utilisée |
| Projet de démonstration | 42 espaces, 402 équipements | 12 espaces, 64 équipements | un jeu plus petit reste vérifiable à l'œil et intégralement cohérent d'un agent à l'autre |
| Préfixe des paramètres partagés | configurable, jamais en dur | configurable dans `brand.ts` et `project.md` | les exemples des prompts le notent `XXX_`, qui n'est la valeur de personne ; la plateforme dit au modèle, en tête de chaque appel, par quoi remplacer cette notation |
| Convention BIM | lue par l'Agent 1 | `bim-convention.md`, extrait rédigé par le BIM Manager | le PDF de la convention n'est pas transmis au modèle, délibérément (le CCTP et le CCFSSI le sont) : c'est l'extrait, choisi par le BIM Manager, qui fait foi. Sans cet extrait, l'Agent 1 travaille sans convention — il le signale, et ne produit qu'une proposition à valider de bout en bout |

---

## Stack

Next.js 16 · React 19 · TypeScript strict · Tailwind CSS 4 · [AI SDK](https://sdk.vercel.ai) + Claude · pyRevit (côté Revit)

Aucune base de données : tout est fichier JSON sur le système de fichiers. Aucune authentification : plateforme interne, un sélecteur de projet suffit.

---

## Roadmap indicative

Extensions envisagées mais pas encore implémentées :
- **Mise au point du pont sur une maquette réelle** — les onze opérations sont écrites, aucune n'a tourné sous Revit
- **Agent 12** — génération DOE (Dossier des Ouvrages Exécutés) après réception
- **Gestion des deltas** — recalcul incrémental quand le CCTP ou la maquette changent en cours de projet
- **Multi-utilisateur avec verrouillage** — plusieurs projeteurs sur le même projet en parallèle
- **Connecteur ACC** — dépôt automatique des livrables sur Autodesk Construction Cloud avec gestion des indices C01/C02
- **Export PDF** — génération des livrables imprimables depuis l'interface
- **Bibliothèque de profils constructeurs** — capitaliser les règles constructeur d'un projet à l'autre
