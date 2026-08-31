# Modèle de projet

> Guide complet pas à pas : [`docs/GETTING-STARTED.md`](../../docs/GETTING-STARTED.md)

Le plus simple est de déplier **« Nouveau projet »** sur la page d'accueil de la plateforme :
elle fait cette copie pour vous. Sinon, à la main :

```bash
# macOS / Linux
mkdir -p clients/mon-client/projects/MON-PROJET
cp -R clients/_template/. clients/mon-client/projects/MON-PROJET/
rm clients/mon-client/projects/MON-PROJET/README.md
```

```powershell
# Windows — PowerShell
New-Item -ItemType Directory -Force clients\mon-client\projects
Copy-Item -Recurse clients\_template clients\mon-client\projects\MON-PROJET
Remove-Item clients\mon-client\projects\MON-PROJET\README.md
```

La plateforme détecte le nouveau projet au rechargement de la page.

## Ce qu'il faut remplir

| Fichier | Qui le lit | Sans lui |
|---|---|---|
| `project.md` | tous les agents | les agents ignorent le type d'établissement, le phasage et les bâtiments |
| `bim-convention.md` | Agents 1, 2, 3, 7, 8 | pas de règle de nommage ni d'abréviation de niveau |
| `bim-convention.pdf` | personne — c'est la pièce contractuelle | rien de plus : un PDF n'est pas transmis au modèle, seul l'extrait ci-dessus l'est |
| `cctp.pdf` | Agents 4, 5, 6, 10 | les propositions reposent sur les seules règles générales |
| `ccfssi.pdf` | Agents 3, 4, 5 | pas de prescription fonctionnelle projet |
| `constructor-rules.md` | Agent 7 | **l'Agent 7 refuse de démarrer** |
| `deliverables-list.json` | Agents 1 et 8 | aucun contenant à créer ni à peupler |
| `constructor-datasheets/` | Agent 10 | **l'Agent 10 refuse de démarrer** |

Les trois PDF ne sont pas fournis dans ce modèle : déposez-les à la racine du
dossier projet avec exactement ces noms de fichiers.

`bim-convention.md` est le seul document que vous devez **rédiger** plutôt que
déposer. Le squelette fourni tient en cinq sections : c'est exactement ce que la
chaîne consomme de votre convention, pas une transcription intégrale.

## Le dossier `outputs/`

Un sous-dossier par agent, déjà créé. Chaque agent écrit uniquement dans le
sien. Un fichier `_status.json` y est ajouté par la plateforme à la première
exécution : il porte le drapeau `ready_for_next_agent` et le journal des
validations. Ne l'éditez pas à la main — c'est l'audit trail du projet.
