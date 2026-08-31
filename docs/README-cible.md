# SSI BIM Factory — plateforme multi-agent

Une chaîne d'agents IA spécialisés (11 agents, de la préparation de maquette au contrôle qualité final) pour automatiser la production des livrables SSI dans Autodesk Revit. Chaque agent a son prompt, ses règles métier et son dossier de spécifications JSON, consommées ensuite par des scripts pyRevit/Dynamo qui exécutent le travail dans Revit.

Le template tourne **sans aucune clé API** : il démarre en mode démonstration avec un projet fictif inspiré du modèle Data Center. Branchez vos clés quand vous voulez passer au réel.

---

## Démarrage en 2 minutes

```bash
cd platform
npm install
npm run dev
```

Ouvrez http://localhost:3000. En mode démonstration, les agents servent des réponses pré-écrites sur un projet fictif « DC-DEMO » (petit data center à 2 salles, 42 espaces, 402 équipements).

---

## Passer au réel

### 1. Faites-la vôtre

Éditez **[`platform/src/config/brand.ts`](platform/src/config/brand.ts)**. C'est le seul fichier à toucher pour remplacer la démonstration par vos éléments : nom du BE, cartouche des livrables, préfixe des paramètres partagés Revit (par défaut `BYES_`, à adapter selon votre entreprise), et surtout `companyContext` — le texte injecté dans les prompts qui décrit votre méthode, vos habitudes, vos constructeurs préférés.

Aucun nom de client, de projet ou de constructeur n'est codé en dur ailleurs dans le code.

### 2. Donnez-lui un cerveau

```bash
cd platform
cp .env.example .env.local
```

Renseignez `ANTHROPIC_API_KEY` ([console Anthropic](https://console.anthropic.com/settings/keys)). C'est la seule clé qui change vraiment l'expérience : sans elle les agents récitent, avec elle ils raisonnent.

Les autres variables (Autodesk Construction Cloud, connecteurs Revit/Dynamo, transcription de réunions projet) sont optionnelles et documentées dans [`.env.example`](platform/.env.example).

### 3. Créez votre premier client et projet

```bash
mkdir -p clients/digital-realty/projects/PAR14
cp clients/_template/* clients/digital-realty/projects/PAR14/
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
├── clients/                             # Un dossier par client, sous-dossiers par projet
│   ├── _template/                       # Modèle vide pour démarrer un nouveau projet
│   ├── digital-realty/
│   │   ├── brand.md                     # Charte client (identité, exigences transverses)
│   │   └── projects/
│   │       ├── PAR14/                   # Projet Data Center Les Ulis
│   │       │   ├── project.md           # Fiche projet (type, phases, contraintes)
│   │       │   ├── bim-convention.pdf   # Convention BIM du projet
│   │       │   ├── cctp.pdf             # CCTP applicable
│   │       │   ├── ccfssi.pdf           # CCFSSI applicable
│   │       │   ├── constructor-rules.md # Règles constructeur retenu (CHUBB, Siemens...)
│   │       │   ├── deliverables-list.xlsx
│   │       │   ├── constructor-datasheets/  # Fiches techniques équipements
│   │       │   └── outputs/             # Livrables JSON par agent (voir plus bas)
│   │       └── PAR15/                   # Autre projet du même client
│   └── chr-lyon/
│       └── projects/
│           └── HOP-URG-2026/            # Hôpital, autre type d'établissement
│
├── platform/                            # L'application Next.js
│   └── src/
│       ├── config/brand.ts              # ← COMMENCEZ ICI
│       ├── data/                        # Données de démonstration (projet DC-DEMO fictif)
│       ├── lib/agents.ts                # Charge les prompts depuis .claude/agents/
│       ├── lib/paths.ts                 # Câblage vers dossiers clients/ et outputs/
│       └── lib/workflow.ts              # Enforce la chaîne séquentielle Agent 1 → 11
│
└── shared-libraries/                    # Ressources réutilisées d'un projet à l'autre
    ├── revit-families/                  # Familles SSI par constructeur
    ├── legend-templates/                # Légendes standards par thème
    └── standards/                       # Normes et réglementations de référence
```

### Structure des livrables par projet

Chaque projet a son dossier `outputs/` organisé **par agent**, dans l'ordre de la chaîne :

```
clients/digital-realty/projects/PAR14/outputs/
├── 01-preparation-maquette/       # Sortie Agent 1
│   ├── project_tree.json
│   ├── views.json
│   ├── sheets.json
│   └── schedules.json
├── 02-espaces/                    # Sortie Agent 2
│   └── spaces.json
├── 03-zoning/                     # Sortie Agent 3
│   ├── zones.json
│   └── space_zone_mapping.json
├── 04-analyse-risques/            # Sortie Agent 4
│   ├── risk_analysis.json
│   └── validation-status.json     # Traçabilité des validations projeteur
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
│   ├── aspire_exports/            # Un fichier JSON par réseau d'aspiration
│   └── technical_notes/           # Notes en markdown
└── 11-controle-qualite/
    ├── audit_reports/             # Un rapport par exécution, horodaté
    └── correction_plans/
```

**Chaque agent consomme les sorties des précédents et écrit uniquement dans son propre sous-dossier.** Pas de collision, pas d'ambiguïté sur qui a produit quoi.

**L'application lit le dossier parent.** [`platform/src/lib/paths.ts`](platform/src/lib/paths.ts) remonte d'un cran pour trouver `clients/`, `.claude/agents/` etc. Gardez cette structure : déplacer `platform/` ailleurs casse le chargement des agents et des livrables.

---

## Chaîne séquentielle imposée

À la différence du template marketing où les agents sont des outils librement mobilisables, la SSI BIM Factory **impose l'ordre de la chaîne**. Un agent ne peut être lancé que si les sorties des agents amont sont validées.

L'interface affiche un tableau de bord d'avancement par projet :

```
Projet PAR14 (Data Center Les Ulis)
─────────────────────────────────────────────────
  ✅ Agent 1 — Préparation maquette      [validé le 05/08/2026]
  ✅ Agent 2 — Espaces (42)              [validé le 06/08/2026]
  ✅ Agent 3 — Zoning (24 ZD, 5 ZMS)     [validé le 07/08/2026]
  🔄 Agent 4 — Analyse de risques        [en cours, 28/42 validées]
  ⏸ Agent 5 — Implantation               [bloqué : attend Agent 4]
  ⏸ Agent 6 — Câblage                    [bloqué]
  ...
```

Les agents « bloqués » ne sont pas lançables tant que leurs dépendances ne sont pas résolues. C'est géré par [`platform/src/lib/workflow.ts`](platform/src/lib/workflow.ts) qui lit le `ready_for_next_agent: true` de chaque sortie.

Un projeteur peut **court-circuiter cette règle** pour du debug ou de la reprise en cas d'exception, mais le contournement est journalisé dans l'audit trail du projet.

---

## Contexte projet — les fichiers à remplir

Chaque projet a un dossier de contexte que les agents lisent au démarrage. Le template `clients/_template/` fournit les fichiers vides à copier :

### `project.md`
Fiche synthétique du projet lue par tous les agents pour connaître le contexte général :

```markdown
# Projet PAR14 — Data Center Les Ulis

## Type d'établissement
Data Center — code du travail applicable

## Client
Digital Realty (via Equans Data Centers)

## Phasage
- PAR14.01 : Shell & Core + FOH + VRD + DT01
- PAR14.02 à PAR14.05 : Fit-out DT02 à DT05

## Constructeur SSI retenu
CHUBB Aritech Advanced MxPro5 (voir constructor-rules.md)

## Contraintes majeures
- Certification LEED Gold
- Disponibilité élevée (redondance de détection)
- 20 salles informatiques (2.5 MW IT chacune)
```

### `bim-convention.pdf`
La convention BIM du projet. L'Agent 1 en extrait les règles de nommage, préfixes de paramètres partagés, niveaux, etc.

### `cctp.pdf` et `ccfssi.pdf`
Le CCTP et le CCFSSI applicables. L'Agent 4 (analyse de risques) et l'Agent 5 (implantation) y cherchent les prescriptions techniques.

### `constructor-rules.md`
Les règles du constructeur retenu, saisies librement par le projeteur en début de projet (voir prompt Agent 7 §3 pour la structure attendue). Exemple :

```markdown
# Règles constructeur — CHUBB Aritech MxPro5

## Format d'adresse
L{loop:02d}-{point:03d}

## Limites
- Max points par boucle : 200
- Réservé 1–10 pour modules système

## Consommations (fiches techniques v3.2)
Voir constructor-datasheets/chubb-mxpro5.pdf
```

### `deliverables-list.xlsx`
La liste des livrables attendus (feuilles, nomenclatures, tableaux). Lue par l'Agent 1 pour créer les contenants vides, et par l'Agent 8 pour les peupler.

### `constructor-datasheets/`
Un fichier par référence produit, avec les consommations réelles (courant de veille, courant d'alarme). Lu par l'Agent 10 pour le bilan de puissance.

---

## Modifier les agents

Chaque agent est un fichier markdown dans [`.claude/agents/`](.claude/agents/) :

```markdown
---
name: Agent 4 — Analyse de risques
description: Produit une fiche d'analyse par local avec proposition technique argumentée
model: opus
tools: Read, Write
depends_on: [agent2, agent3]
produces: outputs/04-analyse-risques/
---

<le system prompt complet — voir agent4-analyse-risques.md>
```

Le champ `depends_on` déclare les agents amont ; `produces` déclare le dossier de sortie. Ces méta-données sont lues par le moteur de workflow pour enforcer la chaîne.

Éditez le corps du fichier pour changer le comportement de l'agent — les prompts sont relus à chaque requête, pas besoin de redémarrer. Utile pour ajuster une règle métier en cours de projet.

Ajouter un nouvel agent (par exemple un Agent 12 « génération DOE ») demande aussi de le déclarer dans [`platform/src/lib/agents.ts`](platform/src/lib/agents.ts) (`ACTIVE_SLUGS`, `PRETTY_NAMES`, `ROLES`, `AGENT_UI`) et de le positionner dans la chaîne via `workflow.ts`.

---

## Interaction avec Revit — le pont Dynamo

Les agents ne parlent pas directement à Revit. Chaque sortie JSON est consommée par un script pyRevit/Dynamo qui exécute le travail dans la maquette :

```
Agent LLM → JSON dans outputs/{agent}/ → script Dynamo → modification Revit
```

Les scripts Dynamo sont livrés séparément dans [`bridge-scripts/`](bridge-scripts/), un par agent. Ils sont conçus pour :
- Lire le JSON produit par l'agent
- Vérifier la validité structurelle avant exécution
- Écrire les modifications dans Revit (création de vues, placement d'équipements, écriture de paramètres partagés…)
- Renvoyer un rapport d'exécution qui alimente le suivi projet

Le workflow standard :
1. L'agent LLM produit son JSON dans `outputs/{agent}/`.
2. Le projeteur valide le contenu depuis l'interface web.
3. Le script Dynamo est déclenché (bouton « Exécuter dans Revit » dans l'interface, ou lancement manuel depuis Revit).
4. Le rapport d'exécution est archivé et affiché.

Pour l'Agent 11 (contrôle qualité), un script Dynamo spécifique produit d'abord un **export de contrôle** (inventaire réel de la maquette) que l'agent consomme pour comparer aux JSON amont.

---

## Bon à savoir

**Les données de démonstration sont entièrement fictives.** Le projet DC-DEMO, ses locaux, ses équipements et ses adresses sont inventés. Aucune référence à un vrai projet ou à un vrai constructeur n'est présente dans les données de démo.

**L'Agent 10 (calculs) ne fait pas d'arithmétique lui-même.** C'est délibéré : sur des dizaines ou centaines d'équipements, le risque d'erreur silencieuse d'un LLM est inacceptable pour un livrable d'ingénierie signé. L'agent structure le calcul, un script Python aval exécute les sommes et renvoie les résultats à injecter. Voir prompt Agent 10 §1.

**L'Agent 11 (contrôle qualité) ne modifie rien.** Il constate et pointe vers l'agent à relancer. Le projeteur pilote les corrections.

**Chaque validation projeteur est journalisée.** Sur chaque sortie, un `validation-status.json` trace qui a validé quoi, quand, avec quels ajustements. Ces logs sont l'audit trail du projet — indispensable pour un livrable signé.

**Si vous publiez ce dossier après y avoir mis vos données** : vérifiez le `.gitignore`, et pensez aux archives. Les documents CCTP/CCFSSI et les fiches techniques constructeur sont typiquement confidentiels.

---

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · [AI SDK](https://sdk.vercel.ai) + Claude Opus 4.7 · Puppeteer (export PDF) · pyRevit / Dynamo (côté Revit)

---

## Roadmap indicative

Extensions envisagées mais pas encore implémentées :
- **Agent 12** — Génération DOE (Dossier des Ouvrages Exécutés) après réception
- **Gestion des deltas** — recalcul incrémental quand le CCTP ou la maquette changent en cours de projet
- **Multi-utilisateur avec verrouillage** — plusieurs projeteurs sur le même projet en parallèle
- **Connecteur ACC** — dépôt automatique des livrables sur Autodesk Construction Cloud avec gestion des indices C01/C02
- **Bibliothèque de profils constructeurs** — capitaliser les règles constructeur d'un projet à l'autre (aujourd'hui saisies à chaque projet, cf. Agent 7)
