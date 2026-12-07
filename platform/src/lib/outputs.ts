import fs from "node:fs/promises";
import path from "node:path";
import "server-only";

import type { AgentDefinition, AgentSlug } from "@/lib/agents";
import { agentOutputDir, assertSafeId } from "@/lib/paths";

/**
 * Lecture / écriture des sorties d'agents et de leur journal de validation.
 *
 * Le drapeau `ready_for_next_agent` vit dans un `_status.json` écrit par la
 * plateforme, à côté des JSON produits par l'agent. Deux raisons :
 *   1. un agent produit parfois plusieurs fichiers (Agent 1, 8, 10) — le
 *      dossier a besoin d'un état unique ;
 *   2. les JSON d'agents restent intacts, tels que les consommera Dynamo.
 *
 * En l'absence de `_status.json`, on retombe sur le `qa_report.ready_for_next_agent`
 * du JSON de l'agent, conformément aux prompts.
 */

export const STATUS_FILE = "_status.json";
/** Conversation projeteur ↔ agent, gérée par `chat.ts`. */
export const CHAT_FILE = "_chat.json";
/** Historique des exécutions, géré par `versions.ts`. */
export const VERSIONS_DIR = "_versions";
/** Points de vigilance et réponses du projeteur, gérés par `vigilance.ts`. */
export const VIGILANCE_FILE = "_vigilance.json";
/**
 * Réponse brute du modèle. Archivée et consultable — c'est la trace de ce que
 * l'agent a réellement dit — mais **pas un livrable** : elle contient déjà,
 * mot pour mot, le JSON écrit à côté. La compter comme livrable la faisait
 * réinjecter dans le prompt de chaque agent aval, où elle pesait entre un
 * quart et deux tiers de la charge, en pure redite.
 */
export const TRACE_FILE = "_agent_response.md";

/** Fichiers de service : ni livrables, ni archivés. */
const INTERNAL_FILES = new Set([STATUS_FILE, CHAT_FILE, VIGILANCE_FILE]);

/** Ce qui ne compte pas comme livrable : service + trace. */
const NOT_DELIVERABLE = new Set([...INTERNAL_FILES, TRACE_FILE]);

export type OutputSource = "demo" | "live" | "manual";

export interface JournalEntry {
  at: string;
  action:
    | "produced"
    | "validated"
    | "invalidated"
    | "override"
    | "reset"
    | "vigilance"
    | "skipped"
    | "unskipped"
    /** Spécification exécutée dans la maquette par le pont pyRevit. */
    | "executed"
    /** Relevé de l'extension Revit importé à destination de cet agent. */
    | "imported";
  by: string;
  detail?: string;
}

export interface AgentStatus {
  agent: AgentSlug;
  ready_for_next_agent: boolean;
  produced_at: string | null;
  produced_by: OutputSource | null;
  validated_at: string | null;
  validated_by: string | null;
  /** Contournement explicite de la chaîne par le projeteur, toujours journalisé. */
  override: { active: boolean; reason: string; at: string; by: string } | null;
  /**
   * Agent déclaré sans objet sur ce projet — la chaîne est calibrée pour un
   * data center, elle est trop lourde pour un aménagement d'ERP modeste. Le
   * motif est obligatoire : c'est une réduction de périmètre, elle doit
   * apparaître au dossier de traçabilité.
   */
  not_applicable: { active: boolean; reason: string; at: string; by: string } | null;
  files: string[];
  /** Audit trail du projet — indispensable pour un livrable signé. */
  journal: JournalEntry[];
}

export interface OutputFile {
  /** Chemin relatif au dossier de sortie de l'agent. */
  name: string;
  /** Contenu JSON parsé, ou `null` si le fichier n'est pas du JSON. */
  json: unknown;
  /** Contenu brut, conservé pour les notes markdown. */
  raw: string;
  bytes: number;
}

/** Utilisateur par défaut : la plateforme est mono-utilisateur à ce stade. */
export const DEFAULT_ACTOR = "projeteur";

export function emptyStatus(agent: AgentSlug): AgentStatus {
  return {
    agent,
    ready_for_next_agent: false,
    produced_at: null,
    produced_by: null,
    validated_at: null,
    validated_by: null,
    override: null,
    not_applicable: null,
    files: [],
    journal: [],
  };
}

export async function readStatus(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
): Promise<AgentStatus | null> {
  const file = path.join(agentOutputDir(clientId, projectId, agent.produces), STATUS_FILE);
  try {
    const parsed = JSON.parse(await fs.readFile(file, "utf8")) as Partial<AgentStatus>;
    return { ...emptyStatus(agent.slug), ...parsed, agent: agent.slug };
  } catch {
    return null;
  }
}

export async function writeStatus(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  status: AgentStatus,
): Promise<void> {
  const dir = agentOutputDir(clientId, projectId, agent.produces);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(
    path.join(dir, STATUS_FILE),
    `${JSON.stringify(status, null, 2)}\n`,
    "utf8",
  );
}

/** Liste les fichiers produits par un agent, sous-dossiers compris. */
export async function readOutputs(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
): Promise<OutputFile[]> {
  const dir = agentOutputDir(clientId, projectId, agent.produces);
  const names = await listFilesRecursive(dir);

  const files = await Promise.all(
    names
      .filter((name) => !NOT_DELIVERABLE.has(name) && !name.endsWith(".gitkeep"))
      .map(async (name): Promise<OutputFile> => {
        const raw = await fs.readFile(path.join(dir, name), "utf8");
        let json: unknown = null;
        if (name.endsWith(".json")) {
          try {
            json = JSON.parse(raw);
          } catch {
            json = null;
          }
        }
        return { name, json, raw, bytes: Buffer.byteLength(raw) };
      }),
  );

  return files.sort((a, b) => orderOf(agent, a.name) - orderOf(agent, b.name) || a.name.localeCompare(b.name));
}

/** Les fichiers déclarés dans AGENT_UI passent devant, dans leur ordre déclaré. */
function orderOf(agent: AgentDefinition, name: string): number {
  const index = agent.ui.outputFiles.indexOf(name);
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

async function listFilesRecursive(dir: string, prefix = ""): Promise<string[]> {
  let entries: import("node:fs").Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }

  const files: string[] = [];
  for (const entry of entries) {
    // L'historique est à la racine du dossier de sortie. Ne pas y descendre :
    // il contient des copies des livrables, qui seraient présentées comme des
    // livrables et réarchivées à l'exécution suivante.
    if (!prefix && entry.name === VERSIONS_DIR) continue;

    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...(await listFilesRecursive(path.join(dir, entry.name), relative)));
    } else if (entry.isFile()) {
      files.push(relative);
    }
  }
  return files;
}

/**
 * Noms des fichiers à archiver, sans lire leur contenu. La trace en fait
 * partie — l'historique doit dire ce que le modèle a répondu, pas seulement
 * ce qu'on en a extrait.
 */
export async function listOutputNames(dir: string): Promise<string[]> {
  const names = await listFilesRecursive(dir);
  return names.filter((name) => !INTERNAL_FILES.has(name) && !name.endsWith(".gitkeep"));
}

/**
 * Taille de la trace, ou `null` si elle n'existe pas.
 *
 * Un `stat` plutôt qu'une lecture : la page annonce son poids et propose de la
 * télécharger. La charger pour l'afficher reviendrait à la faire transiter à
 * chaque affichage de l'agent, ce qu'on cherche précisément à éviter.
 */
export async function traceSize(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
): Promise<number | null> {
  const file = path.join(agentOutputDir(clientId, projectId, agent.produces), TRACE_FILE);
  try {
    return (await fs.stat(file)).size;
  } catch {
    return null;
  }
}

/**
 * Écrit les fichiers d'un agent. Les clés peuvent contenir un sous-chemin
 * (`aspire_exports/SP-00-101.json`). Les valeurs `string` sont écrites telles
 * quelles — c'est le cas des notes techniques en markdown.
 */
export async function writeOutputs(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  files: Record<string, unknown>,
): Promise<string[]> {
  const dir = agentOutputDir(clientId, projectId, agent.produces);

  const written: string[] = [];
  for (const [name, content] of Object.entries(files)) {
    for (const segment of name.split("/")) assertSafeId(segment, "fichier de sortie");

    const target = path.join(dir, name);
    await fs.mkdir(path.dirname(target), { recursive: true });
    const body = typeof content === "string" ? content : `${JSON.stringify(content, null, 2)}\n`;
    await fs.writeFile(target, body, "utf8");
    written.push(name);
  }

  return written;
}

/** Supprime les sorties d'un agent et son statut, en conservant le dossier. */
export async function clearOutputs(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
): Promise<void> {
  const dir = agentOutputDir(clientId, projectId, agent.produces);
  for (const name of await listFilesRecursive(dir)) {
    // La conversation survit à la réinitialisation : c'est de la traçabilité,
    // pas un livrable. L'historique aussi — `listFilesRecursive` ne descend
    // pas dans `_versions/`, il est donc hors d'atteinte d'office. Effacer ce
    // qu'un agent a produit ne doit pas effacer la preuve qu'il l'a produit.
    if (name.endsWith(".gitkeep") || name === CHAT_FILE) continue;
    await fs.rm(path.join(dir, name), { force: true });
  }
}

/**
 * Repli quand aucun `_status.json` n'existe : on lit le
 * `qa_report.ready_for_next_agent` du premier JSON qui le porte.
 */
export function readinessFromOutputs(files: OutputFile[]): boolean | null {
  for (const file of files) {
    const flag = extractReadyFlag(file.json);
    if (flag !== null) return flag;
  }
  return null;
}

function extractReadyFlag(json: unknown): boolean | null {
  if (!json || typeof json !== "object") return null;
  const record = json as Record<string, unknown>;

  if (typeof record["ready_for_next_agent"] === "boolean") {
    return record["ready_for_next_agent"];
  }

  const qaReport = record["qa_report"];
  if (qaReport && typeof qaReport === "object") {
    const flag = (qaReport as Record<string, unknown>)["ready_for_next_agent"];
    if (typeof flag === "boolean") return flag;
  }

  return null;
}

export function journalEntry(
  action: JournalEntry["action"],
  by: string,
  detail?: string,
): JournalEntry {
  return {
    at: new Date().toISOString(),
    action,
    by,
    ...(detail ? { detail } : {}),
  };
}
