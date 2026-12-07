import "server-only";

import { brand } from "@/config/brand";
import { DEMO_PROJECTS } from "@/data/demo";
import type { DemoStep } from "@/data/demo/types";
import type { AgentDefinition } from "@/lib/agents";
import { loadAgents } from "@/lib/agents";
import { EXTRACTED_FILES, readAgentDocuments } from "@/lib/documents";
import { readOutputs } from "@/lib/outputs";
import { readModelInputs } from "@/lib/bridge";
import { localModelFor } from "@/lib/localModel";
import { readProjectContext } from "@/lib/projects";

/**
 * Aiguillage entre données de démonstration et exécution réelle.
 *
 * Sans clé d'API (ni Anthropic, ni Google), la plateforme sert les réponses
 * pré-écrites du projet fictif DC-DEMO : rien ne plante, le projeteur peut
 * dérouler toute la chaîne pour comprendre de quoi il s'agit. Avec une clé,
 * les mêmes prompts partent vers le modèle avec le contexte projet et les
 * sorties amont validées.
 */

export type Provider = "anthropic" | "google" | "claude-code" | "local";

/**
 * Fournisseur retenu. `SSI_PROVIDER=claude-code` fait passer les agents par
 * Claude Code installé sur le poste, sans clé, et `SSI_PROVIDER=local` par un
 * modèle servi en local (Ollama, llama.cpp). C'est un choix explicite : la
 * plateforme ne peut pas savoir seule qu'un compte ou un serveur l'attend. Sinon le
 * fournisseur se déduit de la clé présente, Google l'emportant quand les deux
 * existent.
 */
export function provider(): Provider {
  if (process.env.SSI_PROVIDER === "claude-code") return "claude-code";
  if (process.env.SSI_PROVIDER === "local") return "local";
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) return "google";
  return "anthropic";
}

export function isDemoMode(): boolean {
  if (process.env.SSI_DEMO_MODE === "1") return true;
  if (provider() === "claude-code" || provider() === "local") return false;
  return !process.env.ANTHROPIC_API_KEY && !process.env.GOOGLE_GENERATIVE_AI_API_KEY;
}

export function demoReason(): string {
  if (process.env.SSI_DEMO_MODE === "1") return "SSI_DEMO_MODE=1 dans .env.local";
  return "aucune clé API dans .env.local (ANTHROPIC_API_KEY ou GOOGLE_GENERATIVE_AI_API_KEY), et SSI_PROVIDER (claude-code ou local) non renseigné";
}

/**
 * Modèles derrière les paliers déclarés en tête des prompts (`model: opus`).
 *
 * Le palier est une décision d'ingénierie, prise prompt par prompt : un agent
 * qui arbitre une implantation n'a pas les mêmes besoins qu'un agent qui
 * recopie des quantités. L'identifiant, lui, est une décision d'exploitation
 * qui bougera à chaque génération de modèles — d'où la table, en un seul point.
 */
const ANTHROPIC_TIERS: Record<string, string> = {
  opus: "claude-opus-4-5",
  sonnet: "claude-sonnet-4-5",
  haiku: "claude-haiku-4-5",
};

/** Claude Code résout lui-même ses alias vers la dernière génération. */
const CLAUDE_CODE_TIERS: Record<string, string> = {
  opus: "opus",
  sonnet: "sonnet",
  haiku: "haiku",
};

const GOOGLE_TIERS: Record<string, string> = {
  opus: "gemini-3.6-flash",
  sonnet: "gemini-3.6-flash",
  haiku: "gemini-3.6-flash",
};

/**
 * Modèle d'un agent. `SSI_MODEL` (ou `ANTHROPIC_MODEL` par compatibilité)
 * est une épingle facultative qui force **toute** la chaîne sur un modèle —
 * pour comparer deux générations, ou contourner une indisponibilité. Sans elle,
 * chaque agent utilise le palier qu'il déclare ; un palier inconnu est passé
 * tel quel, ce qui permet d'épingler un modèle précis dans le header d'un
 * seul prompt.
 */
export function modelFor(agent: AgentDefinition): string {
  const pin = process.env.SSI_MODEL ?? process.env.ANTHROPIC_MODEL;
  if (pin) return pin;

  const current = provider();
  if (current === "local") {
    // Affiché sur la page de l'agent : un modèle manquant s'y lit, l'appel le refusera.
    try {
      return localModelFor(agent.model);
    } catch {
      return `aucun modèle local pour le palier « ${agent.model} »`;
    }
  }
  const tiers =
    current === "google" ? GOOGLE_TIERS : current === "claude-code" ? CLAUDE_CODE_TIERS : ANTHROPIC_TIERS;
  return tiers[agent.model] ?? agent.model;
}

export function hasDemoData(projectId: string, slug: string): boolean {
  return Boolean(DEMO_PROJECTS[projectId]?.[slug]);
}

/** Réponse pré-écrite d'un agent, éventuellement pour une sous-étape donnée. */
export function demoResponse(
  projectId: string,
  slug: string,
  stepId?: string,
): DemoStep | null {
  const response = DEMO_PROJECTS[projectId]?.[slug];
  if (!response) return null;
  if (stepId && response.steps?.[stepId]) return response.steps[stepId];
  return response;
}

export interface UpstreamOutput {
  slug: string;
  name: string;
  files: { name: string; payload: string }[];
}

/**
 * Sérialisation destinée au modèle : sans indentation.
 *
 * Les fichiers restent indentés sur le disque — ils se relisent, et un script
 * Dynamo les consomme. Mais l'indentation d'un JSON de plusieurs centaines
 * d'équipements est un tiers de sa masse, et elle n'apprend rien au modèle.
 * Un fichier illisible en JSON est transmis tel quel.
 */
function forModel(file: { json: unknown; raw: string }): string {
  if (file.json === null) return file.raw;
  try {
    return JSON.stringify(file.json);
  } catch {
    return file.raw;
  }
}

/** Sorties des agents amont, telles qu'elles seront injectées dans le prompt. */
export async function collectUpstream(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
): Promise<UpstreamOutput[]> {
  const agents = await loadAgents();

  const upstream = await Promise.all(
    agent.dependsOn.map(async (slug): Promise<UpstreamOutput | null> => {
      const dependency = agents.find((candidate) => candidate.slug === slug);
      if (!dependency) return null;
      const files = await readOutputs(clientId, projectId, dependency);
      return {
        slug,
        name: dependency.prettyName,
        files: files.map((file) => ({ name: file.name, payload: forModel(file) })),
      };
    }),
  );

  return upstream.filter((entry): entry is UpstreamOutput => entry !== null);
}

/**
 * Le préfixe des paramètres partagés est une donnée du projet, pas de l'agent.
 * Les exemples des prompts le notent `XXX_`, faute de quoi ils citeraient le
 * code d'un client dans onze fichiers. Reste à le dire au modèle : sans cette
 * consigne, il recopie la notation, et la maquette hérite de paramètres
 * `XXX_Zone_Detection` que plus personne ne rattrape avant Revit.
 */
function prefixInstruction(prefix: string): string {
  return [
    `Préfixe des paramètres partagés de ce projet : \`${prefix}\`.`,
    "Tout paramètre partagé que tu produis commence par ce préfixe, écrit tel quel.",
    "Les exemples du prompt ci-dessous le notent `XXX_` : c'est une notation, jamais une valeur.",
  ].join("\n");
}

/**
 * Entrée d'un agent, découpée du plus stable au plus changeant.
 *
 * Ce découpage n'est pas cosmétique : c'est lui qui rend le cache de prompt
 * possible. Anthropic ne sait mettre en cache qu'un **préfixe** — tout ce qui
 * précède un point de rupture. Ranger le contexte projet avant le prompt de
 * l'agent, et le prompt avant les sorties amont, fait que les treize appels
 * d'une chaîne partagent le même début, et qu'une réexécution partage aussi le
 * deuxième bloc. L'ordre inverse ne cacherait rien.
 */
export interface AgentInput {
  /** Identique pour les onze agents d'un projet : méthode du BE, préfixe, documents. */
  project: string;
  /** Identique d'une exécution à l'autre : le prompt de l'agent et les documents qu'il lit. */
  agent: string;
  /** Ce qui change : sorties des dépendances directes. */
  upstream: string;
}

export async function buildAgentInput(
  clientId: string,
  projectId: string,
  agent: AgentDefinition,
  options: { previousStep?: boolean } = {},
): Promise<AgentInput> {
  const context = await readProjectContext(clientId, projectId);
  const upstream = await collectUpstream(clientId, projectId, agent);

  // Ce que la maquette rapporte à cet agent. L'Agent 6 en dépend : il n'a pas
  // à supposer un cheminement dans un bâtiment qu'il ne voit pas. Absent, il
  // le dira lui-même — mieux vaut un agent qui refuse qu'un agent qui invente.
  const fromModel = await readModelInputs(clientId, projectId, agent.slug);

  // Une sous-étape autre que la première travaille sur ce que l'agent a
  // lui-même produit au tour précédent. Sans cela, la phase B de l'Agent 6
  // devait spécifier « le scénario retenu » sans avoir sous les yeux les
  // scénarios qu'elle avait proposés : elle repartait de zéro, en mode réel,
  // sans que rien ne le signale.
  const own = options.previousStep
    ? (await readOutputs(clientId, projectId, agent)).map((file) => ({
        name: file.name,
        payload: forModel(file),
      }))
    : [];

  // Le CCTP et le CCFSSI pèsent des dizaines de milliers de jetons : ils vont
  // dans le bloc de l'agent, aux seuls agents qui déclarent les lire (`reads`).
  // Le bloc projet, partagé par les treize appels, n'en garde que la mention.
  const read = await readAgentDocuments(clientId, projectId, agent.reads);

  const documents = context.documents
    .map((document) =>
      document.present
        ? document.content
          ? `### ${document.label} (${document.file})\n\n${document.content}`
          : EXTRACTED_FILES.includes(document.file)
            ? `### ${document.label} (${document.file}) — présent ; son texte est transmis aux seuls agents qui le lisent`
            : `### ${document.label} (${document.file}) — présent, format binaire non extrait`
        : `### ${document.label} (${document.file}) — ABSENT`,
    )
    .join("\n\n");

  const upstreamBlocks = upstream
    .map((entry) =>
      entry.files.length === 0
        ? `### ${entry.name} — aucune sortie trouvée`
        : entry.files
            .map((file) => `### ${entry.name} — ${file.name}\n\n\`\`\`json\n${file.payload}\n\`\`\``)
            .join("\n\n"),
    )
    .join("\n\n");

  return {
    project: [
      brand.companyContext,
      "",
      prefixInstruction(context.sharedParameterPrefix),
      "",
      `# Contexte projet — ${context.ref.title}`,
      "",
      documents,
      "",
      `Fiches techniques constructeur disponibles : ${
        context.datasheets.length > 0 ? context.datasheets.join(", ") : "aucune"
      }.`,
    ].join("\n"),

    // Les documents lus suivent le prompt dans le même bloc : stables d'une
    // exécution à l'autre du même agent, ils profitent du même point de cache.
    agent: read
      ? [agent.prompt, "", "# Documents du projet que tu lis", "", read].join("\n")
      : agent.prompt,

    upstream: [
      upstream.length > 0
        ? ["# Sorties validées des agents amont", "", upstreamBlocks].join("\n")
        : "# Aucun agent amont — tu es le point d'entrée de la chaîne.",
      ...(fromModel.length > 0
        ? [
            "",
            fromModel.length > 1 ? "# Relevés de la maquette" : "# Relevé de la maquette",
            "",
            fromModel
              .map((input) => `### ${input.label} (${input.file})\n\n\`\`\`json\n${input.payload}\n\`\`\``)
              .join("\n\n"),
          ]
        : []),
      ...(own.length > 0
        ? [
            "",
            "# Ta sortie de la sous-étape précédente",
            "",
            own
              .map((file) => `### ${file.name}\n\n\`\`\`json\n${file.payload}\n\`\`\``)
              .join("\n\n"),
          ]
        : []),
    ].join("\n"),
  };
}
