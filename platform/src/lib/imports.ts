import "server-only";

import { createHash } from "node:crypto";
import type { Dirent } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

import type { AgentSlug } from "@/lib/agents";
import { DEFAULT_ACTOR } from "@/lib/outputs";
import { outputsDir, projectDir, workstationDocumentsDir } from "@/lib/paths";

/**
 * Socle d'import des relevés écrits par l'extension Revit SSI Partners.
 *
 * Leurs boutons commencent par un contrôle de licence : le pont ne peut pas
 * les déclencher. Le projeteur les clique, la plateforme lit ce qu'ils
 * écrivent — directement dans les dossiers du poste, ou par téléversement en
 * secours. Les deux passent par `storeImport`, et seul le premier est
 * vérifié : on sait d'où vient le fichier parce qu'on l'a pris soi-même.
 *
 * Ce module copie, empreinte et archive. La lecture du contenu (forme, colonne
 * vide, géométrie à retirer) revient aux lecteurs par export, et le journal
 * des agents destinataires au runner, comme toute écriture du `_status.json`.
 */

export const IMPORTS_DIR = "_imports";
const INDEX_FILE = "index.json";

export interface ExtensionExport {
  /** Le bouton tel que le projeteur le voit dans le ruban. */
  button: string;
  label: string;
  /**
   * `documents` : sous le dossier Documents du poste, nommé par le titre de la
   * maquette. `maquette` : à côté du fichier Revit, dans le dossier que
   * `project.md` déclare — le nom ne porte alors pas le titre.
   */
  root: "documents" | "maquette";
  dir: string;
  kind: "file" | "folder";
  format: "json" | "csv";
  /**
   * Le nom attendu pour une maquette donnée. `null` tant qu'il n'a pas été
   * relevé sur un poste : on refuse de chercher plutôt que de deviner.
   */
  pattern: ((title: string) => RegExp) | null;
  /** Clé du JSON qui porte le titre de la maquette, vérifiée à l'import. */
  modelField: string | null;
  agents: AgentSlug[];
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const STAMP = String.raw`\d{8}_\d{4,6}`;

/**
 * Les exports de l'extension utiles à la chaîne, relevés sur la version
 * 2026.12.04 (voir `docs/V2-EXTENSION-SSIP.md`). Rien n'est en dur ailleurs :
 * un export nouveau ou déplacé se déclare ici, comme `MODEL_INPUTS` pour le pont.
 */
export const EXTENSION_EXPORTS: Record<string, ExtensionExport> = {
  "extraction-far": {
    button: "Analyse › Extraction FAR",
    label: "Extraction FAR — espaces, hauteurs, plafonds, zones",
    root: "documents",
    dir: "FAR_Audit",
    kind: "file",
    format: "json",
    pattern: (title) => new RegExp(`^extraction_${escape(title)}_${STAMP}\\.json$`),
    modelField: "modele",
    agents: ["agent2-creation-espaces", "agent4-analyse-risques"],
  },
  "audit-maquette": {
    button: "Analyse › Audit maquette",
    label: "Audit maquette — niveaux, espaces, matériels placés",
    root: "documents",
    dir: "FAR_Audit",
    kind: "file",
    format: "json",
    pattern: (title) => new RegExp(`^audit_${escape(title)}_${STAMP}\\.json$`),
    modelField: "modele",
    agents: ["agent11-controle-qualite"],
  },
  "espaces-archi": {
    button: "Projet › Espaces depuis archi",
    label: "Espaces depuis archi — correspondance pièces ↔ espaces",
    root: "documents",
    dir: path.join("SSI Partners Revit", "rapports"),
    kind: "file",
    format: "json",
    pattern: (title) => new RegExp(`^espaces_archi_${escape(title)}_${STAMP}\\.json$`),
    modelField: null,
    agents: ["agent2-creation-espaces"],
  },
  "chemins-ssi": {
    button: "Câblage › Chemins SSI",
    label: "Chemins SSI — classement et continuité des chemins de câbles",
    root: "maquette",
    dir: "SSI_Audit",
    kind: "folder",
    format: "csv",
    pattern: () => new RegExp(`^Chemins_${STAMP}$`),
    modelField: null,
    agents: ["agent6-cablage"],
  },
  "audit-donnees": {
    button: "Câblage › Audit données",
    label: "Audit données — qualité des données équipements",
    root: "maquette",
    dir: "SSI_Audit",
    kind: "folder",
    format: "csv",
    // Le nom du sous-dossier n'a pas été relevé.
    pattern: null,
    modelField: null,
    agents: ["agent11-controle-qualite"],
  },
};

export interface RevitModel {
  title: string;
  /** Dossier du fichier Revit, souvent un partage réseau. */
  folder: string | null;
}

/**
 * Lit la section « Maquettes Revit » de `project.md` :
 *
 *     - `PARA4_SSI_R26` — dossier : `\\nas\affaires\PARA4\Revit`
 *
 * Les exports sont nommés par le titre de la maquette : c'est lui qui
 * rattache un fichier du poste à ce projet plutôt qu'à un autre.
 */
export function parseModels(markdown: string): RevitModel[] {
  const section = /^##\s+Maquettes\s+Revit\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(markdown)?.[1];
  if (!section) return [];

  const models: RevitModel[] = [];
  for (const line of section.split("\n")) {
    const match = /^\s*[-*]\s+`([^`]+)`(?:.*?dossier\s*:\s*`([^`]+)`)?/i.exec(line);
    if (match?.[1]) models.push({ title: match[1].trim(), folder: match[2]?.trim() ?? null });
  }
  return models;
}

async function readModels(clientId: string, projectId: string): Promise<RevitModel[]> {
  try {
    return parseModels(await fs.readFile(path.join(projectDir(clientId, projectId), "project.md"), "utf8"));
  } catch {
    return [];
  }
}

export interface Candidate {
  exportId: string;
  model: string;
  name: string;
  path: string;
  modifiedAt: string;
}

function requireExport(exportId: string): ExtensionExport {
  const declared = EXTENSION_EXPORTS[exportId];
  if (!declared) throw new Error(`Export inconnu : ${exportId}.`);
  return declared;
}

async function listDir(dir: string): Promise<Dirent[] | null> {
  try {
    return await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return null;
  }
}

/**
 * Les exports présents sur le poste pour ce projet, les plus récents d'abord.
 * `problems` dit pourquoi une recherche n'a pas pu se faire : une liste vide
 * ne doit jamais vouloir dire à la fois « rien d'exporté » et « pas cherché ».
 */
export async function findCandidates(
  clientId: string,
  projectId: string,
  exportId: string,
): Promise<{ candidates: Candidate[]; problems: string[] }> {
  const declared = requireExport(exportId);
  const models = await readModels(clientId, projectId);
  const problems: string[] = [];

  if (models.length === 0) {
    return {
      candidates: [],
      problems: ["Aucune maquette déclarée : renseignez la section « Maquettes Revit » de project.md."],
    };
  }
  const pattern = declared.pattern;
  if (!pattern) {
    return {
      candidates: [],
      problems: [`${declared.button} : nom d'export non relevé, import par le poste impossible.`],
    };
  }

  const isKind = (entry: Dirent) => (declared.kind === "file" ? entry.isFile() : entry.isDirectory());
  const found: Omit<Candidate, "modifiedAt">[] = [];

  if (declared.root === "documents") {
    const dir = path.join(workstationDocumentsDir(), declared.dir);
    const entries = await listDir(dir);
    if (!entries) problems.push(`Dossier introuvable : ${dir}.`);
    for (const entry of entries ?? []) {
      if (!isKind(entry)) continue;
      const model = models.find((candidate) => pattern(candidate.title).test(entry.name));
      if (model) found.push({ exportId, model: model.title, name: entry.name, path: path.join(dir, entry.name) });
    }
  } else {
    for (const model of models) {
      if (!model.folder) {
        problems.push(`Maquette « ${model.title} » : dossier non déclaré dans project.md, ${declared.button} non cherché.`);
        continue;
      }
      const dir = path.join(model.folder, declared.dir);
      const entries = await listDir(dir);
      if (!entries) {
        problems.push(`Dossier introuvable : ${dir}.`);
        continue;
      }
      for (const entry of entries) {
        if (isKind(entry) && pattern(model.title).test(entry.name)) {
          found.push({ exportId, model: model.title, name: entry.name, path: path.join(dir, entry.name) });
        }
      }
    }
  }

  const candidates = await Promise.all(
    found.map(async (candidate) => ({
      ...candidate,
      modifiedAt: (await fs.stat(candidate.path)).mtime.toISOString(),
    })),
  );
  candidates.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  return { candidates, problems };
}

export interface ImportedFile {
  name: string;
  sha256: string;
  bytes: number;
}

export interface ImportRecord {
  /** Numéro d'import, propre à l'export : `001`, `002`… */
  id: string;
  export: string;
  model: string;
  /** `workstation` : pris par la plateforme sur le poste. `upload` : déposé par le projeteur. */
  origin: "workstation" | "upload";
  /** Un téléversement est d'« origine non vérifiée » : rien ne dit d'où vient le fichier. */
  verified: boolean;
  /** Chemin d'origine sur le poste ; `null` pour un téléversement. */
  source: string | null;
  imported_at: string;
  imported_by: string;
  /** Version de l'extension installée, si le pont a pu la lire. */
  extension_version: string | null;
  files: ImportedFile[];
  /** Empreinte de l'ensemble : celle qui dit si deux imports sont identiques. */
  sha256: string;
}

export type ImportSource =
  | { kind: "workstation"; path: string }
  | { kind: "upload"; model: string; files: { name: string; content: Buffer }[] };

export interface StoreImportOptions {
  clientId: string;
  projectId: string;
  exportId: string;
  source: ImportSource;
  actor?: string;
  extensionVersion?: string | null;
}

const sha256 = (content: Buffer | string) => createHash("sha256").update(content).digest("hex");

function exportDir(clientId: string, projectId: string, exportId: string): string {
  return path.join(outputsDir(clientId, projectId), IMPORTS_DIR, exportId);
}

/** Un nom téléversé ne doit désigner qu'un fichier, dans le dossier d'import. */
function assertPlainName(name: string): void {
  if (!/^[^\\/:]+$/.test(name) || name === "." || name === ".." || name.startsWith(".")) {
    throw new Error(`Nom de fichier refusé : ${name}.`);
  }
}

async function readSource(
  clientId: string,
  projectId: string,
  exportId: string,
  declared: ExtensionExport,
  source: ImportSource,
): Promise<{ model: string; files: { name: string; content: Buffer }[] }> {
  if (source.kind === "upload") {
    const models = await readModels(clientId, projectId);
    if (!models.some((model) => model.title === source.model)) {
      throw new Error(`Maquette « ${source.model} » non déclarée dans project.md.`);
    }
    if (source.files.length === 0) throw new Error("Aucun fichier téléversé.");
    source.files.forEach((file) => assertPlainName(file.name));
    return { model: source.model, files: source.files };
  }

  // Le chemin arrive d'un formulaire : on ne lit que ce que la recherche a
  // elle-même trouvé, jamais un chemin arbitraire du poste.
  const { candidates } = await findCandidates(clientId, projectId, exportId);
  const candidate = candidates.find((entry) => path.resolve(entry.path) === path.resolve(source.path));
  if (!candidate) {
    throw new Error(`${source.path} n'est pas un candidat de ${declared.button} pour ce projet.`);
  }

  if (declared.kind === "file") {
    return { model: candidate.model, files: [{ name: candidate.name, content: await fs.readFile(candidate.path) }] };
  }
  const entries = (await fs.readdir(candidate.path, { withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort();
  if (entries.length === 0) throw new Error(`${candidate.path} est vide.`);
  return {
    model: candidate.model,
    files: await Promise.all(
      entries.map(async (name) => ({ name, content: await fs.readFile(path.join(candidate.path, name)) })),
    ),
  };
}

/**
 * L'export désigne-t-il bien la maquette dont il porte le nom ? Un fichier
 * renommé à la main, ou exporté depuis la mauvaise maquette ouverte, se
 * trahit ici plutôt que dans un livrable.
 */
function assertModel(declared: ExtensionExport, model: string, files: { name: string; content: Buffer }[]): void {
  if (!declared.modelField || declared.format !== "json") return;
  for (const file of files) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(file.content.toString("utf8").replace(/^﻿/, ""));
    } catch {
      throw new Error(`${file.name} n'est pas un JSON lisible.`);
    }
    const value =
      parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>)[declared.modelField] : undefined;
    if (typeof value === "string" && value !== model) {
      throw new Error(`${file.name} porte la maquette « ${value} », pas « ${model} » : export refusé.`);
    }
  }
}

export async function listImports(clientId: string, projectId: string, exportId: string): Promise<ImportRecord[]> {
  try {
    const raw = await fs.readFile(path.join(exportDir(clientId, projectId, exportId), INDEX_FILE), "utf8");
    const parsed = JSON.parse(raw) as { imports?: ImportRecord[] };
    return parsed.imports ?? [];
  } catch {
    return [];
  }
}

/** Le dernier import de chaque export, pour ceux qui en ont un. */
export async function latestImports(clientId: string, projectId: string): Promise<Map<string, ImportRecord>> {
  const latest = new Map<string, ImportRecord>();
  for (const exportId of Object.keys(EXTENSION_EXPORTS)) {
    const last = (await listImports(clientId, projectId, exportId)).at(-1);
    if (last) latest.set(exportId, last);
  }
  return latest;
}

/**
 * Copie un export dans `outputs/_imports/{export}/{NNN}/`, avec ses empreintes,
 * et l'inscrit à l'index. Rien n'est purgé : comme les versions d'agents, les
 * imports successifs restent sur disque.
 *
 * Un contenu identique au dernier import ne crée pas de version : il rendrait
 * caduques les validations aval sans que rien n'ait changé.
 */
export async function storeImport(
  options: StoreImportOptions,
): Promise<{ record: ImportRecord; created: boolean }> {
  const { clientId, projectId, exportId, source } = options;
  const declared = requireExport(exportId);
  const { model, files } = await readSource(clientId, projectId, exportId, declared, source);
  assertModel(declared, model, files);

  const hashed = files.map((file) => ({ name: file.name, sha256: sha256(file.content), bytes: file.content.length }));
  const overall = sha256(hashed.map((file) => `${file.name}:${file.sha256}`).join("\n"));

  const history = await listImports(clientId, projectId, exportId);
  const last = history.at(-1);
  if (last && last.sha256 === overall && last.model === model) return { record: last, created: false };

  const record: ImportRecord = {
    id: String(history.length + 1).padStart(3, "0"),
    export: exportId,
    model,
    origin: source.kind,
    verified: source.kind === "workstation",
    source: source.kind === "workstation" ? source.path : null,
    imported_at: new Date().toISOString(),
    imported_by: options.actor ?? DEFAULT_ACTOR,
    extension_version: options.extensionVersion ?? null,
    files: hashed,
    sha256: overall,
  };

  const dir = exportDir(clientId, projectId, exportId);
  const target = path.join(dir, record.id);
  await fs.mkdir(target, { recursive: true });
  await Promise.all(files.map((file) => fs.writeFile(path.join(target, file.name), file.content)));
  await fs.writeFile(
    path.join(dir, INDEX_FILE),
    `${JSON.stringify({ export: exportId, imports: [...history, record] }, null, 2)}\n`,
  );

  return { record, created: true };
}
