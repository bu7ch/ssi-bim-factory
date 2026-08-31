/**
 * Points de vigilance d'une sortie d'agent.
 *
 * ─────────────────────────────────────────────────────────────────────────
 *  POURQUOI CE FICHIER EXISTE
 *
 *  Le journal enregistrait un geste — « validé le 13/08 par le projeteur » —
 *  sans rien dire de ce que ce geste valait. Onze clics en quatre minutes et
 *  la chaîne entière portait une signature sans contenu.
 *
 *  Les agents déclarent déjà, dans `warnings`, les décisions qu'ils ont prises
 *  sans base ferme : « règle une ZMS par bâtiment appliquée par défaut — à
 *  valider avec le CCFSSI ». Ces phrases étaient enfouies dans le JSON.
 *
 *  Chacune devient ici un point qui exige une réponse explicite avant que la
 *  validation soit possible. Cela n'empêche pas un projeteur pressé de tout
 *  accepter — mais son acceptation est alors nominative, horodatée et attachée
 *  à l'hypothèse précise. C'est la différence entre un tampon et une signature.
 * ─────────────────────────────────────────────────────────────────────────
 */

import fs from "node:fs/promises";
import path from "node:path";
import "server-only";

import type { AgentDefinition } from "@/lib/agents";
import { VIGILANCE_FILE } from "@/lib/outputs";
import type { OutputFile } from "@/lib/outputs";
import { agentOutputDir } from "@/lib/paths";

export type Verdict = "pending" | "accepted" | "arbitrated" | "to_correct";

export interface VigilancePoint {
  /** Stable tant que l'énoncé ne change pas : une réponse suit son point. */
  id: string;
  statement: string;
  /** Fichier de sortie d'où le point provient. */
  source: string;
  verdict: Verdict;
  comment: string | null;
  answered_at: string | null;
  answered_by: string | null;
}

export interface VigilanceRecord {
  /** Version de sortie à laquelle ces points se rapportent. */
  version: number;
  points: VigilancePoint[];
}

const EMPTY: VigilanceRecord = { version: 0, points: [] };

/** Un point non tranché, ou tranché « à corriger », interdit la validation. */
export function blocksValidation(record: VigilanceRecord): VigilancePoint[] {
  return record.points.filter(
    (point) => point.verdict === "pending" || point.verdict === "to_correct",
  );
}

export function pendingCount(record: VigilanceRecord): number {
  return record.points.filter((point) => point.verdict === "pending").length;
}

export async function readVigilance(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
): Promise<VigilanceRecord> {
  const file = path.join(agentOutputDir(clientId, projectId, agent.produces), VIGILANCE_FILE);
  try {
    const parsed = JSON.parse(await fs.readFile(file, "utf8")) as Partial<VigilanceRecord>;
    return {
      version: typeof parsed.version === "number" ? parsed.version : 0,
      points: Array.isArray(parsed.points) ? parsed.points : [],
    };
  } catch {
    return EMPTY;
  }
}

async function writeVigilance(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  record: VigilanceRecord,
): Promise<void> {
  const dir = agentOutputDir(clientId, projectId, agent.produces);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(
    path.join(dir, VIGILANCE_FILE),
    `${JSON.stringify(record, null, 2)}\n`,
    "utf8",
  );
}

/**
 * Reconstruit les points à partir des sorties fraîchement écrites.
 *
 * Les réponses précédentes ne sont **pas** reportées, même sur un énoncé
 * identique : une nouvelle sortie est une nouvelle lecture. Reporter une
 * acceptation d'une version à l'autre reviendrait à valider un contenu que
 * personne n'a relu — c'est exactement ce qu'on cherche à empêcher.
 */
export async function rebuildVigilance(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  files: OutputFile[],
  version: number,
): Promise<VigilanceRecord> {
  const seen = new Set<string>();
  const points: VigilancePoint[] = [];

  for (const file of files) {
    for (const statement of collectWarnings(file.json)) {
      const id = fingerprint(statement);
      if (seen.has(id)) continue;
      seen.add(id);
      points.push({
        id,
        statement,
        source: file.name,
        verdict: "pending",
        comment: null,
        answered_at: null,
        answered_by: null,
      });
    }
  }

  const record: VigilanceRecord = { version, points };
  await writeVigilance(clientId, projectId, agent, record);
  return record;
}

export async function answerPoint(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  input: { pointId: string; verdict: Exclude<Verdict, "pending">; comment: string; by: string },
): Promise<VigilancePoint> {
  const record = await readVigilance(clientId, projectId, agent);
  const point = record.points.find((candidate) => candidate.id === input.pointId);
  if (!point) throw new Error("Point de vigilance introuvable — la sortie a peut-être été refaite.");

  const comment = input.comment.trim();

  // Un arbitrage sans motif n'est pas un arbitrage : c'est ce commentaire qui
  // dit ce qui a été décidé et avec qui.
  if (input.verdict === "arbitrated" && comment.length < 5) {
    throw new Error("Un arbitrage demande d'écrire ce qui a été décidé, et avec qui.");
  }

  point.verdict = input.verdict;
  point.comment = comment || null;
  point.answered_at = new Date().toISOString();
  point.answered_by = input.by;

  await writeVigilance(clientId, projectId, agent, record);
  return point;
}

/**
 * Ramasse les `warnings` où qu'ils soient dans la sortie : le routage recopie
 * les métadonnées communes dans chaque fichier, et certains agents les nichent
 * sous une sous-section.
 *
 * Les deux formes sont acceptées — une chaîne, ou un objet portant un énoncé.
 * Les prompts demandent la forme riche, mais la plateforme ne doit pas perdre
 * un point parce qu'un modèle a répondu plus simplement.
 */
function collectWarnings(json: unknown, depth = 0): string[] {
  if (depth > 4 || json === null || typeof json !== "object") return [];

  const found: string[] = [];

  if (Array.isArray(json)) {
    for (const entry of json) found.push(...collectWarnings(entry, depth + 1));
    return found;
  }

  for (const [key, value] of Object.entries(json as Record<string, unknown>)) {
    if (key === "warnings" && Array.isArray(value)) {
      for (const entry of value) {
        const statement = asStatement(entry);
        if (statement) found.push(statement);
      }
      continue;
    }
    found.push(...collectWarnings(value, depth + 1));
  }

  return found;
}

function asStatement(entry: unknown): string | null {
  if (typeof entry === "string") return entry.trim() || null;
  if (entry === null || typeof entry !== "object") return null;

  const record = entry as Record<string, unknown>;
  const text = ["statement", "message", "warning", "detail", "text"]
    .map((key) => record[key])
    .find((value): value is string => typeof value === "string" && value.trim().length > 0);
  if (!text) return null;

  const impact = record["impact"];
  return typeof impact === "string" && impact.trim() ? `${text.trim()} — ${impact.trim()}` : text.trim();
}

/** FNV-1a : identifiant court et stable, sans dépendance. */
function fingerprint(statement: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < statement.length; index += 1) {
    hash ^= statement.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export const VERDICT_LABELS: Record<Exclude<Verdict, "pending">, string> = {
  accepted: "Accepté",
  arbitrated: "Arbitré",
  to_correct: "À corriger",
};
