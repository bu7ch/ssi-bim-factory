import "server-only";

/**
 * Appel à un modèle servi en local — Ollama, llama-server (llama.cpp), LM
 * Studio — par leur API compatible OpenAI (`/v1/chat/completions`).
 *
 * ── La fenêtre de contexte, contrôlée deux fois ─────────────────────────
 * Un serveur local tronque une entrée trop longue **sans le dire** : Ollama
 * garde par défaut quelques milliers de jetons, et l'agent répond quand même,
 * sur le début de son entrée. C'est la pire des erreurs pour un livrable
 * signé — une réponse fausse qui a l'air complète. D'où deux contrôles :
 *
 *   1. avant l'appel, l'entrée estimée doit tenir dans la fenêtre déclarée
 *      (`SSI_LOCAL_CONTEXT`), sortie réservée comprise ;
 *   2. après l'appel, le nombre de jetons que le serveur dit avoir lus doit
 *      être plausible pour la taille de l'entrée. S'il est trop petit, le
 *      serveur a coupé, et la réponse est refusée.
 *
 * La fenêtre est une donnée obligatoire, jamais une valeur par défaut : c'est
 * le réglage du serveur (`OLLAMA_CONTEXT_LENGTH`, `llama-server -c`) qui
 * décide, et la plateforme ne peut pas le deviner.
 */

/** Sortie réservée, comme pour les fournisseurs distants. */
const MAX_OUTPUT_TOKENS = 16_000;

/** Une grosse sortie sur un Mac prend des dizaines de minutes. */
const TIMEOUT_MS = 45 * 60 * 1000;

/**
 * Estimation de la taille d'une entrée en jetons. Un texte français compte
 * en moyenne quatre caractères par jeton ; l'estimation sert à refuser tôt,
 * le contrôle après l'appel rattrape le reste.
 */
const CHARS_PER_TOKEN_ESTIMATE = 4;

/**
 * Au-delà de huit caractères par jeton lu, aucun tokeniseur ne l'explique sur
 * du texte : le serveur n'a lu qu'une partie de l'entrée.
 */
const CHARS_PER_TOKEN_MAX = 8;

export interface LocalModelRequest {
  system: string;
  prompt: string;
  model: string;
}

export interface LocalModelResult {
  text: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

function required(name: string, purpose: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} non renseigné : ${purpose}.`);
  return value;
}

/** Modèle d'un palier : `SSI_LOCAL_MODEL_OPUS`, sinon `SSI_LOCAL_MODEL`. */
export function localModelFor(tier: string): string {
  const specific = process.env[`SSI_LOCAL_MODEL_${tier.toUpperCase()}`]?.trim();
  if (specific) return specific;
  return required("SSI_LOCAL_MODEL", `aucun modèle local déclaré pour le palier « ${tier} »`);
}

function contextWindow(): number {
  const raw = required("SSI_LOCAL_CONTEXT", "fenêtre de contexte du serveur local, en jetons");
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`SSI_LOCAL_CONTEXT doit être un nombre entier de jetons, pas « ${raw} ».`);
  }
  return value;
}

interface Completion {
  model?: string;
  choices?: { message?: { content?: string }; finish_reason?: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  error?: { message?: string } | string;
}

export async function callLocalModel(request: LocalModelRequest): Promise<LocalModelResult> {
  const base = required("SSI_LOCAL_URL", "adresse du serveur local, par exemple http://192.168.1.20:11434/v1");
  const window = contextWindow();

  const chars = request.system.length + request.prompt.length;
  const estimated = Math.ceil(chars / CHARS_PER_TOKEN_ESTIMATE);
  if (estimated + MAX_OUTPUT_TOKENS > window) {
    throw new Error(
      `Entrée trop longue pour la fenêtre du serveur local : environ ${estimated} jetons, plus ` +
        `${MAX_OUTPUT_TOKENS} réservés à la réponse, pour ${window} déclarés (SSI_LOCAL_CONTEXT). ` +
        `Augmentez la fenêtre du serveur ou passez par un autre fournisseur.`,
    );
  }

  const token = process.env.SSI_LOCAL_TOKEN?.trim();
  const response = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      model: request.model,
      stream: false,
      max_tokens: MAX_OUTPUT_TOKENS,
      messages: [
        { role: "system", content: request.system },
        { role: "user", content: request.prompt },
      ],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  const raw = await response.text();
  let body: Completion;
  try {
    body = JSON.parse(raw) as Completion;
  } catch {
    throw new Error(`Le serveur local a répondu ${response.status} sans JSON lisible : ${raw.slice(0, 300)}.`);
  }
  if (!response.ok) {
    const message = typeof body.error === "string" ? body.error : body.error?.message;
    throw new Error(`Le serveur local a répondu ${response.status} : ${message ?? raw.slice(0, 300)}.`);
  }

  const choice = body.choices?.[0];
  const text = choice?.message?.content;
  if (typeof text !== "string") throw new Error("La réponse du serveur local ne porte pas de texte.");

  if (choice?.finish_reason === "length") {
    throw new Error(
      `Réponse coupée par la limite de sortie (${MAX_OUTPUT_TOKENS} jetons) : le JSON serait tronqué.`,
    );
  }

  const read = body.usage?.prompt_tokens;
  if (typeof read === "number" && read > 0 && chars / read > CHARS_PER_TOKEN_MAX) {
    throw new Error(
      `Entrée tronquée par le serveur local : ${read} jetons lus pour ${chars} caractères envoyés. ` +
        `Sa fenêtre réelle est plus petite que SSI_LOCAL_CONTEXT (${window}) — vérifiez ` +
        `OLLAMA_CONTEXT_LENGTH ou l'option -c de llama-server.`,
    );
  }

  return {
    text,
    model: body.model ?? request.model,
    input_tokens: read ?? 0,
    output_tokens: body.usage?.completion_tokens ?? 0,
    cache_read_tokens: 0,
    cache_write_tokens: 0,
  };
}
