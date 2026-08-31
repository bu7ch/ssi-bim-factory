import "server-only";

import type { AgentDefinition } from "@/lib/agents";
import { type AgentInput, modelFor } from "@/lib/dataSources";

/**
 * Appel au modèle, en un seul endroit pour l'exécution et pour le chat.
 *
 * ── Le cache de prompt ───────────────────────────────────────────────────
 * Anthropic ne met en cache qu'un **préfixe** : tout ce qui précède un point
 * de rupture. D'où l'ordre imposé par `AgentInput`, du plus stable au plus
 * changeant, et trois points de rupture :
 *
 *   1. contexte projet — identique pour les treize appels d'une chaîne ;
 *   2. prompt de l'agent — identique d'une réexécution à l'autre ;
 *   3. sorties amont — identiques tant qu'on ne rejoue pas l'amont.
 *
 * L'arithmétique à connaître avant d'y toucher : une écriture de cache à une
 * heure coûte deux fois le tarif normal, une relecture un dixième. Le seuil de
 * rentabilité est donc à trois usages du même bloc. Le bloc 1 est relu douze
 * fois par chaîne — il gagne dès le premier déroulé. Les blocs 2 et 3 sont un
 * pari sur la réexécution, que le jeu de démonstration valide largement (neuf
 * à douze versions par agent), mais qui reste un pari : c'est pourquoi
 * `_usage.json` compte désormais les jetons lus et écrits en cache. Si le
 * rapport s'inverse sur un projet réel, la donnée sera là pour le dire.
 *
 * Une heure et non cinq minutes parce que la chaîne est à cadence humaine :
 * entre deux exécutions, le projeteur lit la sortie et tranche ses points de
 * vigilance. À cinq minutes, aucun bloc ne serait jamais relu.
 */

const CACHE = { anthropic: { cacheControl: { type: "ephemeral", ttl: "1h" } } } as const;

/** Fenêtre de sortie. Un agent qui dépasse produit un JSON tronqué, pas une erreur. */
const MAX_OUTPUT_TOKENS = 16_000;

export interface ModelTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ModelCall {
  text: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  /** Jetons d'entrée servis par le cache, facturés au dixième. */
  cache_read_tokens: number;
  /** Jetons d'entrée écrits au cache, facturés au double. */
  cache_write_tokens: number;
}

export async function callAgent(
  agent: AgentDefinition,
  input: AgentInput,
  turns: ModelTurn[] = [],
): Promise<ModelCall> {
  const [{ generateText }, { anthropic }] = await Promise.all([
    import("ai"),
    import("@ai-sdk/anthropic"),
  ]);

  const model = modelFor(agent);

  const result = await generateText({
    model: anthropic(model),
    messages: [
      { role: "system", content: input.project, providerOptions: CACHE },
      { role: "system", content: input.agent, providerOptions: CACHE },
      { role: "user", content: input.upstream, providerOptions: CACHE },
      ...turns,
    ],
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  });

  const details = result.usage?.inputTokenDetails;

  return {
    text: result.text,
    model,
    input_tokens: result.usage?.inputTokens ?? 0,
    output_tokens: result.usage?.outputTokens ?? 0,
    cache_read_tokens: details?.cacheReadTokens ?? 0,
    cache_write_tokens: details?.cacheWriteTokens ?? 0,
  };
}
