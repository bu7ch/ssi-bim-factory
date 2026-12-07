import "server-only";

import type { AgentDefinition } from "@/lib/agents";
import { callClaudeCode } from "@/lib/claudeCode";
import { callLocalModel, localModelFor } from "@/lib/localModel";
import { type AgentInput, modelFor, provider as providerName } from "@/lib/dataSources";

/**
 * Appel au modèle, en un seul endroit pour l'exécution et pour le chat.
 *
 * ── Quatre fournisseurs ──────────────────────────────────────────────────
 * La plateforme appelle Anthropic ou Google selon la clé présente, Claude
 * Code installé sur le poste quand `SSI_PROVIDER=claude-code`, ou un modèle
 * servi en local (Ollama, llama.cpp) quand `SSI_PROVIDER=local`. Le choix se
 * fait dans `dataSources.ts` (`provider()`), pas ici.
 *
 * ── Le cache de prompt (Anthropic) ──────────────────────────────────────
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
 * Google Gemini ne gère pas ce cache côté SDK — les compteurs resteront à
 * zéro, et c'est correct : le coût d'entrée de Gemini est assez bas pour
 * que le cache ne soit pas un enjeu.
 */

const ANTHROPIC_CACHE = {
  anthropic: { cacheControl: { type: "ephemeral", ttl: "1h" } },
} as const;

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
  const provider = providerName();

  if (provider === "google") {
    return callGoogle(agent, input, turns);
  }
  if (provider === "claude-code") {
    return callThroughClaudeCode(agent, input, turns);
  }
  if (provider === "local") {
    return callThroughLocalModel(agent, input, turns);
  }
  return callAnthropic(agent, input, turns);
}

// ─────────────────────────────────────────────────────────────────────────
//  Anthropic
// ─────────────────────────────────────────────────────────────────────────

async function callAnthropic(
  agent: AgentDefinition,
  input: AgentInput,
  turns: ModelTurn[],
): Promise<ModelCall> {
  const [{ generateText }, { anthropic }] = await Promise.all([
    import("ai"),
    import("@ai-sdk/anthropic"),
  ]);

  const model = modelFor(agent);

  const result = await generateText({
    model: anthropic(model),
    instructions: [
      { role: "system", content: input.project, providerOptions: ANTHROPIC_CACHE },
      { role: "system", content: input.agent, providerOptions: ANTHROPIC_CACHE },
    ],
    messages: [
      { role: "user", content: input.upstream, providerOptions: ANTHROPIC_CACHE },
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

// ─────────────────────────────────────────────────────────────────────────
//  Google Gemini
// ─────────────────────────────────────────────────────────────────────────

async function callGoogle(
  agent: AgentDefinition,
  input: AgentInput,
  turns: ModelTurn[],
): Promise<ModelCall> {
  const [{ generateText }, { google }] = await Promise.all([
    import("ai"),
    import("@ai-sdk/google"),
  ]);

  const model = modelFor(agent);

  const result = await generateText({
    model: google(model),
    instructions: [input.project, input.agent].join("\n\n---\n\n"),
    messages: [{ role: "user", content: input.upstream }, ...turns],
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  });

  return {
    text: result.text,
    model,
    input_tokens: result.usage?.inputTokens ?? 0,
    output_tokens: result.usage?.outputTokens ?? 0,
    cache_read_tokens: 0,
    cache_write_tokens: 0,
  };
}

// ─────────────────────────────────────────────────────────────────────────
//  Claude Code installé sur le poste
// ─────────────────────────────────────────────────────────────────────────

/**
 * Même découpage que l'API : contexte projet et prompt de l'agent en système,
 * sorties amont en entrée. Les tours de conversation du chat suivent, nommés,
 * puisque `claude -p` ne reçoit qu'un seul message.
 */
async function callThroughClaudeCode(
  agent: AgentDefinition,
  input: AgentInput,
  turns: ModelTurn[],
): Promise<ModelCall> {
  return callClaudeCode({ ...singleMessage(input, turns), model: modelFor(agent) });
}

// ─────────────────────────────────────────────────────────────────────────
//  Modèle servi en local (Ollama, llama.cpp)
// ─────────────────────────────────────────────────────────────────────────

/**
 * Même découpage. `modelFor` rend un libellé lisible quand aucun modèle local
 * n'est déclaré, pour l'affichage ; l'appel, lui, exige le vrai.
 */
async function callThroughLocalModel(
  agent: AgentDefinition,
  input: AgentInput,
  turns: ModelTurn[],
): Promise<ModelCall> {
  const pin = process.env.SSI_MODEL ?? process.env.ANTHROPIC_MODEL;
  return callLocalModel({ ...singleMessage(input, turns), model: pin ?? localModelFor(agent.model) });
}

/** Système d'un côté ; entrée et tours de conversation nommés de l'autre. */
function singleMessage(input: AgentInput, turns: ModelTurn[]): { system: string; prompt: string } {
  const conversation = turns.map((turn) =>
    turn.role === "user" ? `## Projeteur\n\n${turn.content}` : `## Ta réponse précédente\n\n${turn.content}`,
  );
  return {
    system: [input.project, input.agent].join("\n\n---\n\n"),
    prompt: [input.upstream, ...conversation].join("\n\n"),
  };
}
