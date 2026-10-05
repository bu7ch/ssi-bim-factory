import fs from "node:fs/promises";
import path from "node:path";
import "server-only";

import {
  archivedDir,
  archivedProjectDir,
  clientDir,
  clientsDir,
  isSafeId,
  projectDir,
} from "@/lib/paths";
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

export interface ArchiveProjectResult {
  /** Nom du dossier sous `archived/`, suffixé s'il portait déjà une archive. */
  archivedId: string;
  /** Chemin relatif au dépôt, tel qu'on le montre au projeteur. */
  archivedPath: string;
}

/**
 * Retire un projet du périmètre de la plateforme en déplaçant son dossier vers
 * `clients/{client}/archived/`.
 *
 * Rien n'est supprimé, et c'est délibéré : un projet porte ses journaux de
 * validation horodatés, ses contournements motivés, les rapports de l'Agent 11
 * et les pièces contractuelles. Ces artefacts survivent à l'affaire — les
 * effacer depuis un bouton de l'interface serait hors de proportion.
 *
 * `archived/` étant frère de `projects/`, le projet disparaît du sélecteur sans
 * qu'aucun filtre n'ait été ajouté aux lectures.
 */
export async function archiveProject(input: {
  clientId: string;
  projectId: string;
  /** Motif, facultatif, inscrit dans l'`ARCHIVE.md` du dossier déplacé. */
  reason: string;
}): Promise<ArchiveProjectResult> {
  const { clientId, projectId } = input;
  const reason = input.reason.trim();

  // ── Contrôles, tous avant la moindre écriture ───────────────────────────
  if (!isSafeId(clientId) || !isSafeId(projectId)) {
    throw new Error(`Projet invalide : « ${clientId}/${projectId} ».`);
  }
  if (clientId === TEMPLATE_CLIENT) {
    throw new Error(
      `Le modèle « ${TEMPLATE_CLIENT} » ne s'archive pas : c'est lui qui sert à créer les projets.`,
    );
  }

  const source = projectDir(clientId, projectId);
  if (!(await isDirectory(source))) {
    throw new Error(`Le projet « ${clientId}/${projectId} » n'existe pas.`);
  }

  const archivedId = await freeArchiveName(clientId, projectId);

  // ── Écritures ───────────────────────────────────────────────────────────
  await fs.mkdir(archivedDir(clientId), { recursive: true });
  const target = archivedProjectDir(clientId, archivedId);
  await move(source, target);

  // Écrit après le déplacement : un déplacement en échec ne doit pas laisser de
  // trace d'archivage dans un projet resté en service.
  await writeArchiveNote(target, clientId, projectId, reason);

  return { archivedId, archivedPath: `clients/${clientId}/archived/${archivedId}` };
}

/**
 * Un nom libre sous `archived/`. Une archive antérieure n'est jamais écrasée :
 * le même projet peut être archivé, remis en service, puis réarchivé, et les
 * deux états doivent rester consultables.
 */
async function freeArchiveName(clientId: string, projectId: string): Promise<string> {
  if (!(await exists(archivedProjectDir(clientId, projectId)))) return projectId;

  const stamped = `${projectId}-${stamp()}`;
  if (!(await exists(archivedProjectDir(clientId, stamped)))) return stamped;

  // Deux archivages dans la même seconde : le cas est improbable, le laisser
  // écraser une archive ne l'est pas.
  for (let suffix = 2; suffix < 100; suffix += 1) {
    const candidate = `${stamped}-${suffix}`;
    if (!(await exists(archivedProjectDir(clientId, candidate)))) return candidate;
  }

  throw new Error(`Trop d'archives homonymes pour « ${projectId} ».`);
}

function stamp(date = new Date()): string {
  const pad = (value: number): string => String(value).padStart(2, "0");
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

/**
 * `rename` est atomique et instantané, mais refuse de traverser un volume — le
 * dépôt peut vivre sur un partage réseau au bureau d'études. Dans ce cas on
 * recopie d'abord : la source ne part qu'une fois la copie en place.
 */
async function move(source: string, target: string): Promise<void> {
  try {
    await fs.rename(source, target);
    return;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EXDEV") throw error;
  }

  await fs.cp(source, target, { recursive: true, errorOnExist: true });
  await fs.rm(source, { recursive: true, force: true });
}

/** Dit, dans le dossier déplacé, ce qui lui est arrivé et comment le défaire. */
async function writeArchiveNote(
  target: string,
  clientId: string,
  projectId: string,
  reason: string,
): Promise<void> {
  const body =
    `# Projet archivé — ${projectId}\n\n` +
    `- Archivé le : ${new Date().toISOString()}\n` +
    `- Emplacement d'origine : \`clients/${clientId}/projects/${projectId}\`\n` +
    `- Motif : ${reason || "non précisé"}\n\n` +
    `Ce dossier est sorti du périmètre de la plateforme : il n'apparaît plus dans le\n` +
    `sélecteur de projet. Rien n'a été supprimé — sorties d'agents, journaux de\n` +
    `validation, rapports d'audit et pièces contractuelles sont intacts ci-dessous.\n\n` +
    `Pour remettre le projet en service, déplacez ce dossier vers son emplacement\n` +
    `d'origine et supprimez ce fichier.\n`;

  await fs.writeFile(path.join(target, "ARCHIVE.md"), body, "utf8");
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
