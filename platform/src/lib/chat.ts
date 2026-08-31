import fs from "node:fs/promises";
import path from "node:path";
import "server-only";

import type { AgentDefinition, AgentSlug } from "@/lib/agents";
import { getAgent } from "@/lib/agents";
import { buildAgentInput, demoResponse, isDemoMode } from "@/lib/dataSources";
import { callAgent } from "@/lib/model";
import { agentOutputDir } from "@/lib/paths";
import { CHAT_FILE, DEFAULT_ACTOR } from "@/lib/outputs";
import { recordUsage } from "@/lib/usage";
import { extractJsonBlocks } from "@/lib/blocks";
import { applyAgentBlocks, isScriptedStep, runStep } from "@/lib/runner";
import { STATE_LABELS, buildWorkflow, shortName } from "@/lib/workflow";

/**
 * Conversation entre le projeteur et un agent.
 *
 * Une conversation par projet et par agent, stockée à côté du `_status.json`
 * du dossier de sortie : l'échange qui a conduit à une spécification fait
 * partie de la traçabilité du projet, au même titre que les validations.
 *
 * Le chat produit exactement comme le bouton « Lancer » : si la réponse
 * contient des blocs JSON, ils sont écrits dans les fichiers de l'agent, la
 * validation retombe à `false` et la production est journalisée.
 */

/** Au-delà, on ne renvoie que les derniers tours au modèle. */
const HISTORY_WINDOW = 40;

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  at: string;
  /** Fichiers de sortie écrits par ce message, le cas échéant. */
  files?: string[];
  /** Message d'échec (appel modèle, écriture) plutôt que réponse d'agent. */
  error?: boolean;
  /** Réponse servie en mode démonstration. */
  demo?: boolean;
}

export interface Conversation {
  agent: AgentSlug;
  messages: ChatMessage[];
}

export async function readConversation(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
): Promise<Conversation> {
  const file = path.join(agentOutputDir(clientId, projectId, agent.produces), CHAT_FILE);
  try {
    const parsed = JSON.parse(await fs.readFile(file, "utf8")) as Partial<Conversation>;
    return {
      agent: agent.slug,
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    };
  } catch {
    return { agent: agent.slug, messages: [] };
  }
}

async function writeConversation(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  conversation: Conversation,
): Promise<void> {
  const dir = agentOutputDir(clientId, projectId, agent.produces);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(
    path.join(dir, CHAT_FILE),
    `${JSON.stringify(conversation, null, 2)}\n`,
    "utf8",
  );
}

export async function clearConversation(
  clientId: string,
  projectId: string,
  slug: AgentSlug,
): Promise<void> {
  const agent = await getAgent(slug);
  await writeConversation(clientId, projectId, agent, { agent: slug, messages: [] });
}

export interface SendResult {
  ok: boolean;
  reply: ChatMessage;
}

export async function sendMessage(
  clientId: string,
  projectId: string,
  slug: AgentSlug,
  text: string,
): Promise<SendResult> {
  const agent = await getAgent(slug);
  const conversation = await readConversation(clientId, projectId, agent);

  const question: ChatMessage = { role: "user", content: text, at: new Date().toISOString() };
  const history = [...conversation.messages, question];

  const reply = isDemoMode()
    ? await demoReply(clientId, projectId, agent, text)
    : await liveReply(clientId, projectId, agent, history, text);

  await writeConversation(clientId, projectId, agent, {
    agent: slug,
    messages: [...history, reply],
  });

  return { ok: !reply.error, reply };
}

async function liveReply(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  history: ChatMessage[],
  text: string,
): Promise<ChatMessage> {
  const input = await buildAgentInput(clientId, projectId, agent);

  // Contexte projet, prompt de l'agent et sorties amont forment le préfixe
  // stable d'un tour à l'autre : `callAgent` y pose ses points de cache, et
  // seule la question du projeteur part au plein tarif.
  let answer: string;
  try {
    const call = await callAgent(
      agent,
      input,
      history.slice(-HISTORY_WINDOW).map((message) => ({
        role: message.role,
        content: message.content,
      })),
    );
    answer = call.text;

    // Une question au chat est un appel facturé comme un autre : elle doit
    // apparaître au compteur, sans quoi le coût d'un dossier est sous-estimé
    // d'autant.
    await recordUsage(clientId, projectId, {
      agent: agent.slug,
      model: call.model,
      input_tokens: call.input_tokens,
      output_tokens: call.output_tokens,
      cache_read_tokens: call.cache_read_tokens,
      cache_write_tokens: call.cache_write_tokens,
    });
  } catch (error) {
    return {
      role: "assistant",
      content: `Appel au modèle en échec : ${error instanceof Error ? error.message : String(error)}`,
      at: new Date().toISOString(),
      error: true,
    };
  }

  const blocks = extractJsonBlocks(answer);
  const summary = answer.split(/```/)[0]?.trim() || text;

  const files =
    blocks.length > 0
      ? await applyAgentBlocks(
          agent,
          { clientId, projectId, slug: agent.slug, actor: DEFAULT_ACTOR },
          blocks,
          "live",
          summary,
        )
      : [];

  return {
    role: "assistant",
    content: answer,
    at: new Date().toISOString(),
    ...(files.length > 0 ? { files } : {}),
  };
}

/**
 * Verbes qui expriment une intention de production. La détection est
 * volontairement littérale : en mode démonstration, l'agent ne comprend rien,
 * il repère un verbe et sert sa réponse pré-écrite.
 */
const PRODUCTION_VERBS = [
  "produis", "produire", "produit",
  "refais", "refaire", "refait",
  "regenere", "regenerer", "regeneration",
  "relance", "relancer",
  "execute", "executer",
  "lance", "lancer",
  "genere", "generer",
  "calcule", "calculer",
  "vas-y", "go", "ok",
];

function wantsProduction(text: string): boolean {
  const normalized = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return PRODUCTION_VERBS.some((verb) => new RegExp(`\\b${verb}\\b`).test(normalized));
}

/**
 * Sous-étape servie par défaut pour les trois agents qui en ont : on avance
 * d'un cran selon ce qui existe déjà. Redemander une production une fois la
 * dernière étape franchie la rejoue — les scripts aval sont idempotents.
 */
function nextStep(agent: AgentDefinition, existingFiles: string[]): string | undefined {
  if (agent.slug === "agent6-cablage") {
    return existingFiles.includes("topology_scenarios.json") ? "phase-b" : "phase-a";
  }
  if (agent.slug === "agent7-adressage") {
    return existingFiles.includes("addressing.json") ? "passe-2" : "passe-1";
  }
  if (agent.slug === "agent8-livrables") {
    return existingFiles.includes("quantitatives.json") ? "passe-2" : "passe-1";
  }
  if (agent.slug === "agent10-calculs") {
    return existingFiles.includes("power_balance_smsi.json") ? "passe-2" : "passe-1";
  }
  return undefined;
}

async function demoReply(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  text: string,
): Promise<ChatMessage> {
  const snapshot = await buildWorkflow(clientId, projectId);
  const node = snapshot.nodes.find((candidate) => candidate.agent.slug === agent.slug);
  const existing = node?.files.map((file) => file.name) ?? [];
  const at = new Date().toISOString();

  if (!wantsProduction(text)) {
    return { role: "assistant", content: situationReport(agent, node, existing), at, demo: true };
  }

  if (!node?.canRun) {
    return {
      role: "assistant",
      content:
        `Je ne peux pas produire : ${node?.blockedBy.map(shortName).join(", ") ?? "des dépendances"} ` +
        `${(node?.blockedBy.length ?? 0) > 1 ? "ne sont pas validés" : "n'est pas validé"}. ` +
        `Validez l'amont, ou utilisez le contournement explicite depuis le panneau d'exécution.`,
      at,
      demo: true,
      error: true,
    };
  }

  const step = nextStep(agent, existing);

  // Les passes 2 des Agents 7 et 10 ne sont pas des réponses pré-écrites :
  // ce sont des scripts déterministes, qui s'exécutent réellement même en
  // mode démonstration.
  if (isScriptedStep(agent.slug, step)) {
    const result = await runStep({ clientId, projectId, slug: agent.slug, stepId: step });
    return {
      role: "assistant",
      content: result.ok ? result.summary : (result.error ?? "Exécution du script en échec."),
      at,
      demo: true,
      ...(result.files.length > 0 ? { files: result.files } : {}),
      ...(result.ok ? {} : { error: true }),
    };
  }

  const response = demoResponse(projectId, agent.slug, step);
  if (!response) {
    return {
      role: "assistant",
      content:
        `Aucune réponse pré-écrite pour ${agent.prettyName} sur le projet ${projectId}. ` +
        `Renseignez ANTHROPIC_API_KEY dans platform/.env.local pour que l'agent produise réellement.`,
      at,
      demo: true,
      error: true,
    };
  }

  const files = await applyAgentBlocks(
    agent,
    { clientId, projectId, slug: agent.slug, stepId: step, actor: DEFAULT_ACTOR },
    [],
    "demo",
    response.summary,
    response.files,
  );

  return {
    role: "assistant",
    content: [
      response.summary,
      "",
      "— Réponse pré-écrite du mode démonstration. Les fichiers ci-dessus ont bien été écrits ; " +
        "en revanche je n'ai pas raisonné sur votre message.",
    ].join("\n"),
    at,
    demo: true,
    files,
  };
}

/** Ce que l'agent peut dire de lui-même sans raisonner : son rôle et son état. */
function situationReport(
  agent: AgentDefinition,
  node: { state: keyof typeof STATE_LABELS; reason: string } | undefined,
  existing: string[],
): string {
  const dependencies =
    agent.dependsOn.length === 0
      ? "Aucun agent amont : je suis le point d'entrée de la chaîne."
      : `Je dépends de ${agent.dependsOn.map(shortName).join(", ")}.`;

  return [
    "Je suis en mode démonstration : je ne raisonne pas sur votre message, aucune clé API n'est configurée.",
    "",
    `**Mon rôle** — ${agent.role}`,
    `**Dépendances** — ${dependencies}`,
    `**J'écris dans** — \`${agent.produces}\``,
    `**État** — ${node ? `${STATE_LABELS[node.state]}. ${node.reason}` : "inconnu"}`,
    existing.length > 0 ? `**Fichiers produits** — ${existing.join(", ")}` : "",
    "",
    "Demandez-moi de produire (« lance », « refais », « régénère ») et je servirai ma sortie " +
      "pré-écrite, qui sera réellement écrite dans le dossier de sortie. Pour que je raisonne " +
      "sur vos documents, renseignez `ANTHROPIC_API_KEY` dans `platform/.env.local`.",
  ]
    .filter(Boolean)
    .join("\n");
}
