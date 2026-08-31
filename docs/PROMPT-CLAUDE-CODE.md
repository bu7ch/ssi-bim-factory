# Prompt de passation à Claude Code — SSI BIM Factory

Copie ce fichier entier dans une session Claude Code neuve (au démarrage du projet).
Les 11 fichiers d'agents sont dans `agents-source/`, à côté de ce prompt.
Le README cible complet est dans `docs/README-cible.md`.

---

## Contexte

Tu vas créer de zéro un projet appelé **SSI BIM Factory** : une plateforme multi-agent qui automatise la production des livrables SSI (Sécurité Incendie) dans Autodesk Revit. Le projet est destiné à un bureau d'études SSI qui enchaîne des projets de types variés (data centers, hôpitaux, ERP, industrie).

L'architecture cible est directement inspirée du template marketing multi-agent Anthropic (Next.js 16, prompts markdown dans `.claude/agents/`, brand.ts unique point de personnalisation, données lues depuis le dossier parent via `paths.ts`). Le README complet de la cible est fourni dans `docs/README-cible.md` — **lis-le en premier avant toute action** : il décrit précisément l'arborescence attendue, la logique de workflow séquentiel, et la relation avec Revit/Dynamo.

Tu vas produire :
1. L'arborescence complète du projet (dossiers vides prévus par le README)
2. La plateforme Next.js 16 fonctionnelle en mode démonstration (sans clé API)
3. Les 11 agents copiés depuis `agents-source/` dans `.claude/agents/`
4. Le `clients/_template/` avec les fichiers de contexte vides prêts à copier pour un nouveau projet
5. Un projet de démonstration `clients/dc-demo/projects/DC-DEMO/` avec données fictives pour que la plateforme tourne dès `npm run dev`

---

## Spécificités importantes du projet SSI (à ne pas transposer bêtement du template marketing)

### 1. Chaîne séquentielle imposée

À la différence du template marketing où les agents sont librement mobilisables, **la SSI BIM Factory impose l'ordre de la chaîne** : Agent 1 → Agent 2 → … → Agent 11. Un agent ne peut être lancé que si les sorties des agents amont sont validées.

Chaque agent a des méta-données `depends_on` et `produces` dans son header YAML (voir les fichiers dans `agents-source/`). Le moteur de workflow doit lire ces méta-données et enforcer la chaîne :

- Un agent est **prêt** si toutes ses dépendances ont un fichier de sortie avec `ready_for_next_agent: true`
- Un agent est **bloqué** si au moins une dépendance manque ou est en `ready_for_next_agent: false`
- L'UI doit afficher un tableau de bord d'avancement clair (voir README section "Chaîne séquentielle imposée")

Le projeteur peut court-circuiter la règle avec un flag `override` explicitement journalisé.

Crée un fichier `platform/src/lib/workflow.ts` qui gère cette logique.

### 2. Multi-client, multi-projet

L'arborescence est `clients/{client}/projects/{projet}/`. Chaque projet a son propre dossier `outputs/` avec un sous-dossier par agent (`01-preparation-maquette/`, `02-espaces/`, etc.).

L'UI doit permettre de sélectionner un client puis un projet actif. Un sélecteur en haut de page suffit — pas besoin d'authentification à ce stade.

### 3. Contexte projet riche

Chaque projet contient des documents de contexte que les agents lisent au démarrage : convention BIM (PDF), CCTP (PDF), CCFSSI (PDF), règles constructeur (markdown), liste des livrables (Excel), fiches techniques constructeur (PDF).

Pour le prototype, contente-toi de créer les fichiers vides ou avec des marqueurs de position (`.gitkeep`, ou markdown avec un TODO explicite). Le vrai contenu sera fourni projet par projet par le projeteur.

Dans le projet de démonstration DC-DEMO, mets des versions minimales fictives (project.md rempli, constructor-rules.md fictif, deliverables-list.xlsx en JSON simplifié pour éviter la dépendance Excel).

### 4. Interaction Revit — les sorties JSON sont des spécifications

**Les agents ne parlent pas directement à Revit**. Chaque agent produit un JSON dans son `outputs/XX-.../` qui sera ensuite consommé par un script pyRevit/Dynamo (hors périmètre de cette création : les scripts Dynamo seront développés séparément).

Pour le prototype web, cela signifie :
- Les agents affichent leur JSON produit dans l'UI (visualiseur JSON avec pretty-print)
- Un bouton "Valider" fait passer `ready_for_next_agent: true` et débloque l'agent suivant
- Un bouton "Exporter" télécharge le JSON pour transmission au script Dynamo
- Un bouton fictif "Exécuter dans Revit" qui affiche un placeholder ("Nécessite le bridge Dynamo, contactez votre BIM Manager") — c'est la connexion future

### 5. Agent 10 — LLM ne fait pas d'arithmétique

Point méthodologique **critique** : l'Agent 10 (calculs) ne fait pas de sommations lui-même. Il structure le calcul (formules, données d'entrée), un script Python aval exécute les additions, l'agent injecte les résultats et rédige la note technique.

Dans le prototype, simule ce script Python avec une petite fonction TypeScript `platform/src/lib/calculator.ts` qui prend un JSON de spécification de calcul et renvoie les résultats. Ça garde le principe méthodologique visible même sans intégration Python réelle.

### 6. Agent 11 — dernier rempart

L'Agent 11 audit tout et produit une décision binaire `READY` / `NOT_READY`. Il ne modifie rien. Prévois dans l'UI un affichage particulier pour son rapport : plan de correction structuré, pointeurs vers les agents à relancer, historique des audits (chaque audit horodaté est un artefact).

### 7. Préfixe des paramètres partagés Revit

Le préfixe par défaut est `BYES_` (Bouygues Energies & Services, entreprise du projet PAR14 utilisé comme référence). Ce préfixe doit être **configurable via `brand.ts`** — tous les autres BE utiliseront leur propre préfixe. Ne le mets pas en dur dans les agents (les prompts sont génériques, ils lisent le préfixe depuis le contexte projet).

---

## Étapes attendues

**Étape 1 : lecture et compréhension**
Lis `docs/README-cible.md` puis les 11 fichiers d'agents dans `agents-source/`. Ne code rien à ce stade. Une fois lu, résume-moi en 5-10 lignes ta compréhension de la chaîne pour que je valide avant que tu commences.

**Étape 2 : arborescence**
Crée tous les dossiers de l'arborescence cible (voir README section "Comment c'est organisé"), avec les fichiers `.gitkeep` là où nécessaire.

**Étape 3 : plateforme Next.js**
Initialise `platform/` avec Next.js 16, React 19, TypeScript, Tailwind CSS 4. Configure `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`.

Crée les fichiers essentiels :
- `src/config/brand.ts` — configuration BE (nom, préfixe paramètres partagés, cartouche, companyContext)
- `src/lib/paths.ts` — résolution des chemins vers `clients/`, `.claude/agents/`, etc.
- `src/lib/agents.ts` — chargement des prompts d'agents avec parsing du header YAML
- `src/lib/workflow.ts` — moteur de dépendances (depends_on / produces / ready_for_next_agent)
- `src/lib/calculator.ts` — simulateur du script Python aval pour l'Agent 10
- `src/lib/dataSources.ts` — chargement des données de démonstration ou données live

Crée les pages :
- `/` — sélection client/projet + dashboard d'avancement
- `/agents/[slug]` — page par agent : contexte, prompt (lecture seule ou éditable), sorties JSON, boutons valider/exporter/exécuter
- `/audit` — rapport de l'Agent 11 dédié

**Étape 4 : agents**
Copie les 11 fichiers de `agents-source/` vers `.claude/agents/` (préserve les headers YAML tels quels).

**Étape 5 : template client + démo**
Crée `clients/_template/` avec les fichiers de contexte vides annotés.
Crée `clients/dc-demo/projects/DC-DEMO/` avec un projet fictif minimal fonctionnel : un `project.md` rempli, un `constructor-rules.md` fictif avec CHUBB, quelques espaces de démo dans `outputs/02-espaces/spaces.json` pour que la chaîne aval ait quelque chose à consommer.

**Étape 6 : mode démonstration**
En l'absence de clé `ANTHROPIC_API_KEY` dans `.env.local`, la plateforme doit tourner avec des réponses pré-écrites qui décrivent le projet DC-DEMO. Rien ne doit planter — le projeteur doit pouvoir cliquer partout et voir de quoi il s'agit.

**Étape 7 : README à la racine du repo**
Reprends `docs/README-cible.md` et adapte-le si des choix d'implémentation différent (indique-les clairement). Sinon copie-le tel quel.

**Étape 8 : CLAUDE.md**
Crée un `CLAUDE.md` à la racine qui sert de mémo persistant pour les futures sessions Claude Code. Il doit rappeler :
- Le principe de la chaîne séquentielle
- Les 3 pièges à éviter (LLM ≠ arithmétique, agents ne modifient pas Revit directement, chaque validation projeteur est journalisée)
- Où trouver quoi (agents dans `.claude/agents/`, projets dans `clients/`, workflow dans `platform/src/lib/workflow.ts`)

---

## Contraintes techniques

- **Node.js 20+**, **npm** comme package manager
- **Next.js 16** avec l'App Router (pas de Pages Router)
- **React 19** avec Server Components par défaut
- **TypeScript strict** (`strict: true` dans tsconfig)
- **Tailwind CSS 4** pour le styling
- **AI SDK Vercel** (`ai` package) pour l'intégration Claude
- **Aucune base de données** — tout est fichier JSON dans le système de fichiers
- **Aucune authentification** — plateforme interne, sélecteur de projet suffit
- **Pas de Puppeteer** au démarrage (l'export PDF est une évolution future, laisse un stub)

## Éléments à ne pas coder pour l'instant

- Le bridge Dynamo réel (pyRevit / Dynamo scripts) — hors périmètre
- Le connecteur ACC (Autodesk Construction Cloud) — évolution future
- L'export ASPIRE réel — l'agent produit le JSON, l'import ASPIRE est manuel
- Le multi-utilisateur avec verrouillage — évolution future
- L'Agent 12 (DOE) — évolution future

## Style de code

- Fichiers courts et focalisés (un fichier = une responsabilité)
- Commentaires en français dans les fichiers métier, anglais dans les fichiers techniques génériques
- Pas de commentaire évident ("// définition de la variable X"), commentaires uniquement quand la logique n'est pas triviale
- Nomenclature française pour le domaine SSI (`espaces`, `zones`, `détecteurs`, `boucles`) — anglais pour la technique (`workflow`, `router`, `component`)

---

## Ce que je veux voir à la fin

1. `npm install && npm run dev` doit démarrer la plateforme sans erreur
2. La page d'accueil affiche le projet DC-DEMO sélectionné par défaut, avec le tableau de bord des 11 agents et leur état
3. Cliquer sur l'Agent 1 affiche la page dédiée : contexte projet, prompt de l'agent (lecture seule), possibilité de "simuler une exécution" qui produit un JSON pré-écrit
4. Le bouton "Valider" débloque l'Agent 2 dans le dashboard
5. La chaîne complète peut être déroulée en mode démo, jusqu'à l'Agent 11 qui produit un rapport d'audit affiché
6. Un `CLAUDE.md` à la racine pour la mémoire des futures sessions

---

**Commence par l'Étape 1 : lis le README et les 11 agents, puis résume-moi ta compréhension avant de coder quoi que ce soit.**
