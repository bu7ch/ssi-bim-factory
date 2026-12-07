# Recette sur Windows

Les postes du bureau d'études tournent sous Windows — c'est là que vit Revit, donc c'est là que
la plateforme doit être éprouvée. Ce document décrit la mise en recette sur un poste Windows 10
ou 11, et les pièges propres à cet environnement.

## Ce qui est déjà portable

Le code n'a pas d'adhérence à macOS. Vérifié :

- aucun appel à un shell (`child_process`, `execSync`, `spawn`) ;
- tous les chemins passent par `path.join` / `path.resolve`, jamais par une concaténation avec `/` ;
- le garde-fou anti-traversée compare avec `path.sep`, pas avec un `/` codé en dur ;
- le lecteur de front-matter YAML découpe sur `\r?\n` : un fichier d'agent en CRLF donne
  exactement le même graphe de dépendances qu'en LF.

Ce qui bloquait était ailleurs : la documentation ne proposait que des commandes bash, et
l'écran « Aucun projet détecté » renvoyait vers `mkdir -p` / `cp -R`. Il propose désormais le
formulaire de création — un poste Windows sort de son premier démarrage sans ouvrir un terminal.

## 1. Prérequis

**Node.js 20 ou plus** — la 22 LTS est le choix sûr. Depuis PowerShell :

```powershell
winget install OpenJS.NodeJS.LTS
```

Sinon, l'installeur MSI depuis [nodejs.org](https://nodejs.org). Fermez et rouvrez PowerShell,
puis vérifiez :

```powershell
node -v
npm -v
```

Un navigateur récent suffit pour le reste. Ni base de données, ni service à installer.

## 2. Où poser le dossier

**`C:\ssi-bim-factory`**, ou n'importe quel chemin court à la racine d'un disque.

Deux raisons, toutes deux sérieuses :

- **OneDrive.** Un dossier synchronisé qui contient `node_modules` (des dizaines de milliers de
  fichiers) sature le client de synchronisation et corrompt régulièrement les installations.
  Ne mettez pas le projet dans « Documents » si celui-ci est redirigé vers OneDrive.
- **Longueur des chemins.** Windows plafonne historiquement à 260 caractères.
  `C:\Users\prenom.nom\OneDrive - Mon Entreprise\Documents\Projets\...` consomme la moitié du
  budget avant même d'entrer dans `node_modules`.

## 3. Transférer le projet

Copiez tout **sauf** `platform\node_modules\` et `platform\.next\` : ce sont des artefacts de
build, ils se reconstruisent et ne se transportent pas d'un OS à l'autre.

Par archive, c'est le plus simple. Par git, `.gitignore` les exclut déjà.

> **Avant de transférer** : `platform\.env.example` contient encore une clé API réelle, et ce
> fichier-là n'est pas couvert par `.gitignore`. Copier le dossier copie la clé. Elle est à
> retirer et à révoquer sur console.anthropic.com avant toute diffusion.

## 4. La clé API

Sans clé, la plateforme démarre en **mode démonstration** : le projet DC-DEMO répond avec des
réponses pré-écrites, toute la chaîne se déroule, rien n'est appelé à distance. C'est
suffisant pour valider l'ergonomie et le fonctionnement de l'enchaînement — commencez par là.

Pour faire raisonner les agents sur de vrais documents :

```powershell
cd C:\ssi-bim-factory\platform
Copy-Item .env.example .env.local
notepad .env.local
```

Renseignez `ANTHROPIC_API_KEY=sk-ant-…` et enregistrez. `.env.local` est ignoré par git.

**Sans clé, avec Claude Code.** Si Claude Code est installé sur le poste et connecté à un
compte, renseignez plutôt `SSI_PROVIDER=claude-code` dans `.env.local`. Chaque exécution
d'agent lance `claude -p` en mode non interactif, sans aucun outil : l'agent ne fait que
répondre, et c'est la plateforme qui écrit les sorties et le journal. Vérifiez d'abord que
`claude` répond dans un terminal PowerShell. Si l'exécutable n'est pas dans le `PATH`, ou
s'il a été installé par npm (`claude.cmd`), donnez son chemin complet dans `SSI_CLAUDE_BIN`.

**Avec un modèle local.** Pour faire répondre les agents par un modèle servi sur un autre
ordinateur du réseau (Ollama sur un Mac), suivez `docs/MODELE-LOCAL.md` : réglage de la
fenêtre de contexte, tunnel SSH et variables `SSI_LOCAL_*`.

## 5. Installer et lancer

```powershell
cd C:\ssi-bim-factory\platform
npm install
npm run dev
```

Puis <http://localhost:3000>.

Au premier `npm run dev`, Windows affiche une demande de pare-feu pour Node.js. Autorisez sur
les **réseaux privés** uniquement — refuser n'empêche pas `localhost`, mais bloque l'accès
depuis un autre poste (voir §7).

## 6. Le parcours de recette

En mode démonstration, sur le projet **DC-DEMO**, la chaîne doit se dérouler de bout en bout :

1. Agent 1 → « Lancer », puis « Valider la sortie ». Les voies aval s'allument une à une.
2. Agent 6 se joue en deux phases (a puis b), l'Agent 10 en deux passes.
3. La passe 2 de l'Agent 10 n'appelle aucun modèle : c'est le script de calcul qui somme.
   Attendez **653,1 mA en veille**, **1216 mA en alarme**, **9,923 Ah** → `AES-DEMO-12`, avec
   la trace ligne par ligne.
4. Les Agents 8, 9 et 10 se débloquent **ensemble** dès l'Agent 7 validé — c'est la fourche du
   graphe, pas un bug d'affichage.
5. L'Agent 11 doit rendre **NOT_READY**. Le jeu de démonstration contient un écart volontaire
   (un indicateur d'action manquant dans le synoptique SDI) : c'est le contrôle triangulaire
   qui fait son travail. Un `READY` ici serait le vrai symptôme.

Vérifiez aussi le journal (`/audit`) : chaque exécution, chaque validation et chaque
contournement doit y figurer, horodaté.

## 7. Tester depuis un autre poste

La plateforme est un site web : un seul poste l'héberge, les autres l'ouvrent dans un
navigateur. Sur le poste hôte :

```powershell
npm run dev:lan
```

Relevez son adresse (`ipconfig`, ligne « Adresse IPv4 »), puis depuis un autre poste du même
réseau : `http://192.168.x.x:3000`.

Si la page ne s'ouvre pas, c'est le pare-feu. En PowerShell **administrateur** sur l'hôte :

```powershell
New-NetFirewallRule -DisplayName "SSI BIM Factory" -Direction Inbound -Protocol TCP -LocalPort 3000 -Profile Private -Action Allow
```

Il n'y a **aucune authentification** : quiconque atteint le port voit et pilote tous les
projets. À réserver au réseau interne, et à revoir avant tout usage réel.

## 8. Pièges Windows et parades

| Symptôme | Cause | Parade |
|---|---|---|
| `npm : impossible de charger le fichier …\npm.ps1` | Politique d'exécution PowerShell | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, ou lancez `npm.cmd install` |
| `npm install` échoue sur un `ETIMEDOUT` / `ECONNRESET` | Proxy d'entreprise | `npm config set proxy http://proxy:port` et `https-proxy` idem |
| `npm run build` échoue en récupérant une police | `next/font/google` télécharge Saira et IBM Plex au build ; `fonts.googleapis.com` est souvent filtré | Faire ouvrir le domaine, ou builder une fois hors du réseau d'entreprise — le résultat est mis en cache |
| Installation interminable, ventilateur à fond | Defender analyse chaque fichier de `node_modules` | Exclure `C:\ssi-bim-factory` dans Sécurité Windows → Protection contre les virus → Exclusions |
| `EPERM` / `ENOENT` aléatoires | OneDrive synchronise `node_modules` | Déplacer le projet hors du dossier synchronisé (§2) |
| `Port 3000 is already in use` | Autre service | `npm run dev -- -p 3001` |
| Accents cassés dans un `project.md` édité au Bloc-notes | Fichier enregistré en ANSI | Enregistrer en **UTF-8** ; le Bloc-notes récent le fait par défaut, pas les anciens |

## 9. Vérifier une modification

Avant de rendre la main, les deux commandes du projet :

```powershell
cd C:\ssi-bim-factory\platform
npm run typecheck
npm run build
```

L'avertissement de tracing de fichiers au build est attendu.

## 10. Ce qui reste hors périmètre

Rappel utile en recette, pour ne pas chercher ce qui n'existe pas :

- **Le pont pyRevit n'a jamais tourné sur une maquette réelle.** Ses onze opérations sont
  écrites (`bridge-scripts\`), le transport est éprouvé de bout en bout et le calcul
  d'implantation aussi, mais aucun appel à l'API Revit n'a été exécuté. C'est précisément ce
  qu'une recette sur un poste Windows doit établir — voir §11.
- Pas de connecteur ACC, pas d'export ASPIRE réel, pas de génération PDF.
- Pas de verrouillage multi-utilisateur : deux projeteurs sur le même projet en même temps
  s'écrasent mutuellement.
- Le contenu des PDF (CCTP, CCFSSI, convention BIM) n'est jamais extrait. Seuls `.md`, `.json`
  et `.txt` sont transmis aux agents.

## 11. Éprouver le pont vers Revit

Le pont est la seule partie du projet qui ne peut pas être vérifiée ailleurs que sur un poste
Revit. Le reste — transport, empreintes, rapports, calcul d'implantation — est déjà couvert
par les contrôles de `bridge-scripts\tests\`.

### Sans Revit, pour vérifier le câblage de la plateforme

Dans un premier terminal :

```powershell
python bridge-scripts\tests\fake_pyrevit.py
```

Dans un second, la plateforme (`npm run dev`). Les boutons « Exécution dans Revit » répondent
alors pour de bon, avec des rapports complets. C'est ce qu'il faut lancer d'abord : si ça ne
marche pas ici, ça ne marchera pas mieux avec Revit ouvert.

### Avec Revit

1. Installer pyRevit, activer le **serveur de routes** (`pyRevit > Settings > Routes`, port
   `48884`), déclarer l'extension (voir `bridge-scripts\README.md`).
2. Charger au projet les paramètres partagés du BE, **`Space_Ref` et `Repere` compris** : sans
   eux, la chaîne s'exécute une fois et devient impossible à reprendre. Pour les deux
   opérations facultatives (Agents 4 et 10), voir le tableau de `bridge-scripts\README.md` —
   les paramètres de consommation doivent y être déclarés en **« Nombre »**, sans unité.
3. Ouvrir la maquette, puis, sur chaque agent, **l'essai à blanc avant l'exécution**. Il
   résout tout sans rien écrire.

### Ce qu'il faut regarder en priorité

Ce sont les points que le banc d'essai ne peut pas couvrir :

| À vérifier | Pourquoi c'est le point sensible |
|---|---|
| Les familles se posent-elles ? | Une famille hébergée exige un support ; le script ne le choisit pas |
| Les niveaux se résolvent-ils ? | La spécification dit `00`, la maquette dit peut-être `R+0` |
| Les catégories se résolvent-elles ? | Elles sont cherchées dans la langue de l'installation |
| Les espaces se créent-ils ? | Il faut des locaux d'architecte numérotés et des zones closes |
| Les positions sont-elles justes ? | Sur un plateau à noyau central, un équipement peut tomber dans l'îlot |
| Les synoptiques sont-ils lisibles ? | Les écartements sont en millimètres papier, multipliés par l'échelle |

Chaque échec du rapport nomme ce qui manque. Un rapport qui ne porte que des `skipped` sur une
seconde exécution est le résultat attendu : les scripts sont idempotents.
