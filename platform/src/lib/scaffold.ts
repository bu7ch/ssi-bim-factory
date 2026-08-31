import fs from "node:fs/promises";
import path from "node:path";
import "server-only";

import { clientDir, clientsDir, isSafeId, projectDir } from "@/lib/paths";
import { slugify } from "@/lib/slug";
import { TEMPLATE_CLIENT } from "@/lib/projects";

/**
 * Création d'un client et d'un projet depuis l'interface.
 *
 * Reproduit exactement le geste documenté dans `docs/GETTING-STARTED.md` :
 * copie de `clients/_template/`, puis injection du titre et du préfixe dans
 * `project.md`. Le reste du gabarit — les `TODO` à remplir — est conservé tel
 * quel : c'est la liste de courses du projeteur.
 *
 * Tous les contrôles passent avant la première écriture : un refus ne laisse
 * jamais un dossier à moitié créé.
 */

export interface CreateProjectInput {
  /** Client existant, ou `null` si l'on en crée un. */
  clientId: string | null;
  /** Nom lisible du nouveau client, translittéré en identifiant de dossier. */
  newClientName: string;
  /** Code du projet, utilisé tel quel comme nom de dossier (ex. `DC-NORD-01`). */
  projectCode: string;
  projectTitle: string;
  sharedParameterPrefix: string;
}

export interface CreateProjectResult {
  clientId: string;
  projectId: string;
  /** Le client a-t-il été créé au passage ? */
  clientCreated: boolean;
}

export async function createProject(input: CreateProjectInput): Promise<CreateProjectResult> {
  const projectId = input.projectCode.trim();
  const title = input.projectTitle.trim();
  const prefix = input.sharedParameterPrefix.trim();

  // ── Contrôles, tous avant la moindre écriture ───────────────────────────
  if (!projectId) throw new Error("Le code du projet est obligatoire.");
  if (!isSafeId(projectId)) {
    throw new Error(
      `Code de projet invalide : « ${projectId} ». Lettres, chiffres, tiret, point et souligné ` +
        `uniquement — ni espace ni accent.`,
    );
  }
  if (!title) throw new Error("L'intitulé du projet est obligatoire.");
  if (prefix && !/^[A-Za-z0-9_]+$/.test(prefix)) {
    throw new Error(`Préfixe invalide : « ${prefix} ». Lettres, chiffres et soulignés uniquement.`);
  }

  const existingClient = input.clientId?.trim() ?? "";
  let clientId: string;
  let clientCreated = false;

  if (existingClient) {
    if (!isSafeId(existingClient) || existingClient === TEMPLATE_CLIENT) {
      throw new Error(`Client invalide : « ${existingClient} ».`);
    }
    if (!(await isDirectory(clientDir(existingClient)))) {
      throw new Error(`Le client « ${existingClient} » n'existe pas.`);
    }
    clientId = existingClient;
  } else {
    const name = input.newClientName.trim();
    if (!name) throw new Error("Le nom du nouveau client est obligatoire.");

    clientId = slugify(name);
    if (!clientId || !isSafeId(clientId) || clientId === TEMPLATE_CLIENT) {
      throw new Error(
        `Le nom « ${name} » ne donne pas d'identifiant de dossier utilisable. ` +
          `Utilisez au moins une lettre ou un chiffre.`,
      );
    }
    clientCreated = !(await isDirectory(clientDir(clientId)));
  }

  const target = projectDir(clientId, projectId);
  if (await exists(target)) {
    throw new Error(`Le projet « ${clientId}/${projectId} » existe déjà.`);
  }

  const template = path.join(clientsDir(), TEMPLATE_CLIENT);
  if (!(await isDirectory(template))) {
    throw new Error(`Modèle introuvable : clients/${TEMPLATE_CLIENT}/`);
  }

  // ── Écritures ───────────────────────────────────────────────────────────
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.cp(template, target, { recursive: true });

  // Le mode d'emploi du modèle n'a rien à faire dans un projet.
  await fs.rm(path.join(target, "README.md"), { force: true });

  await applyProjectIdentity(target, projectId, title, prefix);

  // Un client existant n'est jamais touché : sa charte reste la sienne.
  if (clientCreated) {
    await writeClientBrand(clientId, input.newClientName.trim());
  }

  return { clientId, projectId, clientCreated };
}

/**
 * Modifie l'identité d'un projet existant : intitulé et préfixe des paramètres
 * partagés. Seules ces deux lignes de `project.md` sont réécrites — tout le
 * reste du fichier est laissé mot pour mot, y compris les sections rédigées
 * par le projeteur. Aucun dossier n'est déplacé.
 */
export async function updateProject(input: {
  clientId: string;
  projectId: string;
  projectTitle: string;
  sharedParameterPrefix: string;
}): Promise<void> {
  const { clientId, projectId } = input;
  const title = input.projectTitle.trim();
  const prefix = input.sharedParameterPrefix.trim();

  if (!isSafeId(clientId) || !isSafeId(projectId) || clientId === TEMPLATE_CLIENT) {
    throw new Error(`Projet invalide : « ${clientId}/${projectId} ».`);
  }
  if (!title) throw new Error("L'intitulé du projet est obligatoire.");
  if (prefix && !/^[A-Za-z0-9_]+$/.test(prefix)) {
    throw new Error(`Préfixe invalide : « ${prefix} ». Lettres, chiffres et soulignés uniquement.`);
  }

  const target = projectDir(clientId, projectId);
  if (!(await isDirectory(target))) {
    throw new Error(`Le projet « ${clientId}/${projectId} » n'existe pas.`);
  }

  await applyProjectIdentity(target, projectId, title, prefix);
}

/**
 * Injecte le titre et le préfixe dans un `project.md`. Partagé entre la
 * création et l'édition : une seule implémentation, donc un seul comportement.
 * Les `TODO` du gabarit restent en place — ils signalent au projeteur ce qui
 * manque encore.
 */
async function applyProjectIdentity(
  target: string,
  projectId: string,
  title: string,
  prefix: string,
): Promise<void> {
  const file = path.join(target, "project.md");

  let markdown: string;
  try {
    markdown = await fs.readFile(file, "utf8");
  } catch {
    markdown = "";
  }

  const heading = `# ${projectId} — ${title}`;

  markdown = markdown.trim()
    ? markdown.replace(/^#\s+.*$/m, heading)
    : `${heading}\n\n## Type d'établissement\n\nTODO\n`;

  if (prefix) {
    const line = `## Préfixe paramètres partagés : ${prefix}`;
    markdown = /^##\s+Pr[ée]fixe\s+param[èe]tres\s+partag[ée]s\s*:.*$/m.test(markdown)
      ? markdown.replace(/^##\s+Pr[ée]fixe\s+param[èe]tres\s+partag[ée]s\s*:.*$/m, line)
      : `${markdown.trimEnd()}\n\n${line}\n`;
  }

  await fs.writeFile(file, markdown, "utf8");
}

async function writeClientBrand(clientId: string, name: string): Promise<void> {
  const file = path.join(clientDir(clientId), "brand.md");
  if (await exists(file)) return;

  await fs.mkdir(clientDir(clientId), { recursive: true });
  await fs.writeFile(
    file,
    `# ${name}\n\n## Exigences transverses\n\n` +
      `TODO — exigences applicables à tous les projets de ce client : format de livraison,\n` +
      `règles de nommage, indices de révision, dépôt sur ACC.\n`,
    "utf8",
  );
}

async function exists(target: string): Promise<boolean> {
  try {
    await fs.stat(target);
    return true;
  } catch {
    return false;
  }
}

async function isDirectory(target: string): Promise<boolean> {
  try {
    return (await fs.stat(target)).isDirectory();
  } catch {
    return false;
  }
}
