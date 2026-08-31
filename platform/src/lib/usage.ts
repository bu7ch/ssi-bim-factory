import fs from "node:fs/promises";
import path from "node:path";
import "server-only";

import type { AgentSlug } from "@/lib/agents";
import { projectDir } from "@/lib/paths";

/**
 * Consommation du modèle, par projet.
 *
 * Un bureau d'études voudra savoir ce que coûte un dossier avant de
 * généraliser la méthode. Le compteur vit à la racine du projet, hors
 * `outputs/` : ce n'est pas un livrable, c'est de la gestion.
 *
 * Seuls les jetons sont enregistrés. Le prix se déduit d'un tarif configuré
 * dans `brand.ts`, laissé vide par défaut — inventer un tarif qui bougera
 * dans six mois ferait un chiffre faux avec l'air d'être juste.
 */

const LEDGER = "_usage.json";

export interface UsageEntry {
  at: string;
  agent: AgentSlug;
  model: string;
  input_tokens: number;
  output_tokens: number;
  /**
   * Jetons d'entrée servis par le cache de prompt, et jetons écrits pour l'y
   * mettre. Absents des exécutions antérieures au cache — d'où l'optionnel,
   * qui évite de compter des zéros comme des mesures.
   */
  cache_read_tokens?: number;
  cache_write_tokens?: number;
}

export interface UsageCounts {
  calls: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

export interface UsageTotals extends UsageCounts {
  /** Détail par agent, du plus consommateur au moins consommateur. */
  byAgent: ({ agent: AgentSlug } & UsageCounts)[];
}

function ledgerPath(clientId: string, projectId: string): string {
  return path.join(projectDir(clientId, projectId), LEDGER);
}

export async function readUsage(clientId: string, projectId: string): Promise<UsageEntry[]> {
  try {
    const parsed: unknown = JSON.parse(await fs.readFile(ledgerPath(clientId, projectId), "utf8"));
    return Array.isArray(parsed) ? (parsed as UsageEntry[]) : [];
  } catch {
    return [];
  }
}

export async function recordUsage(
  clientId: string,
  projectId: string,
  entry: Omit<UsageEntry, "at">,
): Promise<void> {
  const entries = await readUsage(clientId, projectId);
  entries.push({ at: new Date().toISOString(), ...entry });

  const file = ledgerPath(clientId, projectId);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `${JSON.stringify(entries, null, 2)}\n`, "utf8");
}

function empty(): UsageCounts {
  return {
    calls: 0,
    input_tokens: 0,
    output_tokens: 0,
    cache_read_tokens: 0,
    cache_write_tokens: 0,
  };
}

function add(counts: UsageCounts, entry: UsageEntry): UsageCounts {
  return {
    calls: counts.calls + 1,
    input_tokens: counts.input_tokens + entry.input_tokens,
    output_tokens: counts.output_tokens + entry.output_tokens,
    cache_read_tokens: counts.cache_read_tokens + (entry.cache_read_tokens ?? 0),
    cache_write_tokens: counts.cache_write_tokens + (entry.cache_write_tokens ?? 0),
  };
}

export function totals(entries: UsageEntry[]): UsageTotals {
  const byAgent = new Map<AgentSlug, UsageCounts>();

  for (const entry of entries) {
    byAgent.set(entry.agent, add(byAgent.get(entry.agent) ?? empty(), entry));
  }

  return {
    ...entries.reduce(add, empty()),
    byAgent: [...byAgent.entries()]
      .map(([agent, counts]) => ({ agent, ...counts }))
      .sort((a, b) => b.output_tokens - a.output_tokens),
  };
}

/**
 * Part des jetons d'entrée servie par le cache, ou `null` si aucun appel n'a
 * encore eu lieu. C'est le chiffre qui dit si le pari décrit dans `model.ts`
 * tient : en dessous de la moitié sur un projet mené à son terme, les points
 * de rupture sur le prompt d'agent et sur l'amont coûtent plus qu'ils ne
 * rapportent, et il faut les retirer.
 */
export function cacheHitRate(counts: UsageCounts): number | null {
  // `input_tokens` porte déjà le total, cache compris — c'est la convention du
  // SDK (`inputTokens.total = noCache + cacheRead + cacheWrite`). Le rapporter
  // à la somme des deux compterait deux fois les mêmes jetons.
  return counts.input_tokens === 0 ? null : counts.cache_read_tokens / counts.input_tokens;
}

/**
 * Multiplicateurs appliqués au tarif d'entrée par le cache de prompt : un
 * dixième à la relecture, le double à l'écriture pour une rétention d'une
 * heure. Ce sont des conditions de fournisseur, pas des constantes physiques —
 * si elles changent, c'est ici, et le chiffre affiché redevient juste.
 */
const CACHE_READ_RATE = 0.1;
const CACHE_WRITE_RATE = 2;

/** Coût estimé, ou `null` si aucun tarif n'est configuré. */
export function estimateCost(
  counts: Partial<UsageCounts> & { input_tokens: number; output_tokens: number },
  pricing: { inputPerMillion: number; outputPerMillion: number; currency: string } | null,
): string | null {
  if (!pricing) return null;

  const read = counts.cache_read_tokens ?? 0;
  const written = counts.cache_write_tokens ?? 0;
  // `input_tokens` est le total ; le plein tarif ne s'applique qu'au reste.
  const full = Math.max(0, counts.input_tokens - read - written);

  const amount =
    ((full + read * CACHE_READ_RATE + written * CACHE_WRITE_RATE) / 1_000_000) *
      pricing.inputPerMillion +
    (counts.output_tokens / 1_000_000) * pricing.outputPerMillion;

  return `${amount.toFixed(2)} ${pricing.currency}`;
}
