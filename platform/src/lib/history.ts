import "server-only";

import type { AgentDefinition } from "@/lib/agents";
import { type Hunk, type JsonDiff, diffJson, diffLines } from "@/lib/diff";
import { type VersionEntry, readVersionFiles, readVersions } from "@/lib/versions";

/**
 * Comparaison de deux exécutions d'un agent.
 *
 * Assemble l'archivage (`versions.ts`) et les deux moteurs de comparaison
 * (`diff.ts`). Un fichier JSON est comparé structurellement — c'est la lecture
 * métier ; tout le reste ligne à ligne.
 */

export type FileStatus = "added" | "removed" | "modified";

export interface FileComparison {
  name: string;
  status: FileStatus;
  /** Comparaison structurée, quand les deux côtés sont du JSON valide. */
  json: JsonDiff | null;
  /** Repli textuel : markdown, ou JSON illisible d'un côté. */
  hunks: Hunk[] | null;
}

export interface Comparison {
  /** Version de référence. `null` pour la première exécution. */
  from: VersionEntry | null;
  to: VersionEntry;
  files: FileComparison[];
  /** Fichiers identiques entre les deux versions. */
  unchanged: number;
}

export interface History {
  versions: VersionEntry[];
  /** Comparaison demandée, ou la plus récente par défaut. */
  comparison: Comparison | null;
}

export async function readHistory(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  requested?: number,
): Promise<History> {
  const versions = await readVersions(clientId, projectId, agent);
  if (versions.length === 0) return { versions, comparison: null };

  const target =
    versions.find((entry) => entry.version === requested) ?? versions[versions.length - 1];
  if (!target) return { versions, comparison: null };

  return { versions, comparison: await compare(clientId, projectId, agent, versions, target) };
}

async function compare(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  versions: VersionEntry[],
  target: VersionEntry,
): Promise<Comparison> {
  const previous = versions.filter((entry) => entry.version < target.version).pop() ?? null;

  const after = await readVersionFiles(clientId, projectId, agent, target.version);
  const before = previous
    ? await readVersionFiles(clientId, projectId, agent, previous.version)
    : new Map<string, string>();

  const files: FileComparison[] = [];
  let unchanged = 0;

  for (const name of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    const source = before.get(name);
    const result = after.get(name);

    if (source === undefined && result !== undefined) {
      files.push({ name, status: "added", json: null, hunks: null });
      continue;
    }
    if (source !== undefined && result === undefined) {
      files.push({ name, status: "removed", json: null, hunks: null });
      continue;
    }
    if (source === undefined || result === undefined || source === result) {
      unchanged += 1;
      continue;
    }

    files.push({ name, status: "modified", ...compareContents(name, source, result) });
  }

  return { from: previous, to: target, files, unchanged };
}

function compareContents(
  name: string,
  before: string,
  after: string,
): { json: JsonDiff | null; hunks: Hunk[] | null } {
  if (name.endsWith(".json")) {
    const parsedBefore = parse(before);
    const parsedAfter = parse(after);
    if (parsedBefore.ok && parsedAfter.ok) {
      return { json: diffJson(parsedBefore.value, parsedAfter.value), hunks: null };
    }
  }

  return { json: null, hunks: diffLines(before, after) };
}

function parse(raw: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}
