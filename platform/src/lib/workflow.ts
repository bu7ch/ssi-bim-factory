import "server-only";

import type { AgentDefinition, AgentSlug } from "@/lib/agents";
import { loadAgents } from "@/lib/agents";
import { EXTENSION_EXPORTS, type ImportRecord, latestImports } from "@/lib/imports";
import {
  type AgentStatus,
  type OutputFile,
  readOutputs,
  readStatus,
  readinessFromOutputs,
} from "@/lib/outputs";
import { summarize } from "@/lib/summaries";
import { pendingCount, readVigilance } from "@/lib/vigilance";

/**
 * Moteur de la chaîne séquentielle.
 *
 * La règle : un agent n'est lançable que si **toutes** les sorties dont il
 * dépend portent `ready_for_next_agent: true`. Les dépendances viennent du
 * champ `depends_on` des headers YAML — la plateforme n'a aucune chaîne
 * codée en dur, elle lit ce que les prompts déclarent.
 *
 * Ces dépendances forment un graphe, pas un rail : les Agents 8, 9 et 10 se
 * débloquent ensemble dès l'Agent 7 validé. Le tableau de bord les affiche
 * dans l'ordre 1 → 11, mais l'ordre d'exécution réel est celui du graphe.
 *
 * Le projeteur peut court-circuiter la règle via un `override` explicite,
 * systématiquement journalisé dans le `_status.json` de l'agent concerné.
 */

export type WorkflowState =
  /** Une dépendance amont manque ou n'est pas validée. */
  | "blocked"
  /** Dépendances satisfaites, aucune sortie produite : l'agent est lançable. */
  | "ready"
  /** Sorties produites, en attente de validation projeteur. */
  | "produced"
  /** Sorties validées : les agents aval sont débloqués. */
  | "validated"
  /** Déclaré sans objet sur ce projet : ne produit rien et ne bloque personne. */
  | "skipped";

export interface AgentNode {
  agent: AgentDefinition;
  state: WorkflowState;
  status: AgentStatus | null;
  files: OutputFile[];
  /** Agents amont dont la sortie n'est pas validée. */
  blockedBy: AgentSlug[];
  /**
   * Agents amont réexécutés *après* la validation de celui-ci. Sa validation
   * porte donc sur des entrées qui ont changé depuis : elle est caduque sans
   * que rien ne l'ait invalidée. C'est le cas que la chaîne ne voyait pas.
   */
  staleBy: AgentSlug[];
  /**
   * Relevés de l'extension Revit importés après la validation de celui-ci :
   * même caducité que `staleBy`, mais l'entrée qui a bougé vient de la
   * maquette et non d'un agent amont.
   */
  staleImports: string[];
  /** Décisions signalées par l'agent et pas encore tranchées par le projeteur. */
  vigilancePending: number;
  /** Agents aval qui attendent cette sortie. */
  unlocks: AgentSlug[];
  /** L'agent peut-il être lancé maintenant ? */
  canRun: boolean;
  /** Le déblocage vient-il d'un contournement projeteur ? */
  viaOverride: boolean;
  /** Phrase d'explication affichée dans l'interface. */
  reason: string;
  /** Métriques métier extraites des sorties (« 24 ZD, 5 ZMS »). */
  summary: string | null;
}

export interface WorkflowSnapshot {
  clientId: string;
  projectId: string;
  nodes: AgentNode[];
  progress: {
    total: number;
    validated: number;
    produced: number;
    ready: number;
    blocked: number;
    /** Agents validés dont une entrée amont a bougé depuis. */
    stale: number;
    /** Décisions d'agents en attente d'une réponse du projeteur. */
    vigilancePending: number;
    /** Part d'agents validés, en pourcentage entier. */
    percent: number;
  };
  /** Prochain agent actionnable dans l'ordre de la chaîne, s'il y en a un. */
  nextActionable: AgentSlug | null;
}

export async function buildWorkflow(
  clientId: string,
  projectId: string,
): Promise<WorkflowSnapshot> {
  const agents = await loadAgents();
  const imports = await latestImports(clientId, projectId);

  const raw = await Promise.all(
    agents.map(async (agent) => {
      const [status, files, vigilance] = await Promise.all([
        readStatus(clientId, projectId, agent),
        readOutputs(clientId, projectId, agent),
        readVigilance(clientId, projectId, agent),
      ]);
      return { agent, status, files, vigilance };
    }),
  );

  // Une sortie est « prête » si son statut le dit, sinon si le qa_report du
  // JSON produit le dit. Résolution à un seul niveau : la validation d'un
  // agent est un fait lu sur le disque, pas une propriété transitive.
  const readiness = new Map<AgentSlug, boolean>();
  for (const { agent, status, files } of raw) {
    // Un agent sans objet ne bloque pas la suite : l'étape n'existe pas sur ce
    // projet, elle n'est pas « en attente ».
    const declared = status?.not_applicable?.active
      ? true
      : (status?.ready_for_next_agent ?? readinessFromOutputs(files) ?? false);
    readiness.set(agent.slug, declared);
  }

  const dependents = new Map<AgentSlug, AgentSlug[]>();
  for (const { agent } of raw) {
    for (const dependency of agent.dependsOn) {
      dependents.set(dependency, [...(dependents.get(dependency) ?? []), agent.slug]);
    }
  }

  const producedAt = new Map<AgentSlug, string | null>();
  for (const { agent, status } of raw) producedAt.set(agent.slug, status?.produced_at ?? null);

  const nodes: AgentNode[] = raw.map(({ agent, status, files, vigilance }) => {
    const blockedBy = agent.dependsOn.filter((slug) => !readiness.get(slug));
    const viaOverride = Boolean(status?.override?.active) && blockedBy.length > 0;
    const dependenciesMet = blockedBy.length === 0 || viaOverride;
    const hasOutputs = files.length > 0;
    const validated = readiness.get(agent.slug) === true;

    const state: WorkflowState = status?.not_applicable?.active
      ? "skipped"
      : validated
        ? "validated"
        : hasOutputs
          ? "produced"
          : dependenciesMet
            ? "ready"
            : "blocked";

    const staleBy = staleDependencies(agent, status, validated, producedAt);
    const staleImports = staleImportsOf(agent, status, validated, imports);

    return {
      agent,
      state,
      status,
      files,
      blockedBy,
      staleBy,
      staleImports,
      vigilancePending: pendingCount(vigilance),
      unlocks: dependents.get(agent.slug) ?? [],
      canRun: dependenciesMet,
      viaOverride,
      reason: explain(state, blockedBy, staleBy, staleImports, pendingCount(vigilance), viaOverride, status),
      summary: summarize(agent.slug, files),
    };
  });

  const count = (state: WorkflowState) => nodes.filter((node) => node.state === state).length;
  const validated = count("validated");
  const stale = nodes.filter((node) => node.staleBy.length > 0 || node.staleImports.length > 0).length;

  return {
    clientId,
    projectId,
    nodes,
    progress: {
      total: nodes.length,
      validated,
      produced: count("produced"),
      ready: count("ready"),
      blocked: count("blocked"),
      stale,
      vigilancePending: nodes.reduce((total, node) => total + node.vigilancePending, 0),
      percent: nodes.length === 0 ? 0 : Math.round((validated / nodes.length) * 100),
    },
    nextActionable:
      nodes.find((node) => node.state === "ready" || node.state === "produced")?.agent.slug ?? null,
  };
}

/**
 * Un agent validé dont un amont a été réexécuté depuis. La comparaison porte
 * sur les horodatages : `produced_at` de l'amont postérieur au `validated_at`
 * de l'aval. Les deux sont en ISO 8601 UTC, donc l'ordre lexicographique est
 * l'ordre chronologique.
 */
function staleDependencies(
  agent: AgentDefinition,
  status: AgentStatus | null,
  validated: boolean,
  producedAt: Map<AgentSlug, string | null>,
): AgentSlug[] {
  const validatedAt = status?.validated_at;
  if (!validated || !validatedAt) return [];

  return agent.dependsOn.filter((slug) => {
    const upstream = producedAt.get(slug);
    return typeof upstream === "string" && upstream > validatedAt;
  });
}

/** Même règle que `staleDependencies`, appliquée aux relevés importés. */
function staleImportsOf(
  agent: AgentDefinition,
  status: AgentStatus | null,
  validated: boolean,
  imports: Map<string, ImportRecord>,
): string[] {
  const validatedAt = status?.validated_at;
  if (!validated || !validatedAt) return [];

  return Object.entries(EXTENSION_EXPORTS)
    .filter(([exportId, declared]) => {
      const record = imports.get(exportId);
      return declared.agents.includes(agent.slug) && record !== undefined && record.imported_at > validatedAt;
    })
    .map(([exportId]) => exportId);
}

function explain(
  state: WorkflowState,
  blockedBy: AgentSlug[],
  staleBy: AgentSlug[],
  staleImports: string[],
  vigilancePending: number,
  viaOverride: boolean,
  status: AgentStatus | null,
): string {
  const names = blockedBy.map(shortName).join(", ");

  if (state === "produced" && vigilancePending > 0) {
    return `${vigilancePending} point${vigilancePending > 1 ? "s" : ""} de vigilance à trancher avant validation.`;
  }

  switch (state) {
    case "blocked":
      return `Bloqué : en attente de ${names}.`;
    case "ready":
      return viaOverride
        ? `Débloqué par contournement projeteur malgré ${names}.`
        : "Prêt à être lancé.";
    case "produced":
      return blockedBy.length > 0 && !viaOverride
        ? `Sortie produite, mais ${names} n'${blockedBy.length > 1 ? "ont" : "a"} pas été validé : à relire avant de valider.`
        : "Sortie produite, en attente de validation projeteur.";
    case "skipped":
      return `Sans objet sur ce projet — ${status?.not_applicable?.reason ?? "motif non renseigné"}`;
    case "validated": {
      const at = status?.validated_at ? formatDate(status.validated_at) : null;
      if (staleBy.length > 0) {
        const upstream = staleBy.map(shortName).join(", ");
        return (
          `Validé le ${at ?? "?"}, mais ${upstream} ${staleBy.length > 1 ? "ont été réexécutés" : "a été réexécuté"} depuis : ` +
          `comparez les versions avant de vous appuyer sur cette sortie.`
        );
      }
      if (staleImports.length > 0) {
        const labels = staleImports.map((exportId) => EXTENSION_EXPORTS[exportId]?.button ?? exportId).join(", ");
        return (
          `Validé le ${at ?? "?"}, mais un nouveau relevé a été importé depuis (${labels}) : ` +
          `relancez l'agent ou confirmez que sa sortie tient toujours.`
        );
      }
      return at ? `Validé le ${at}.` : "Validé.";
    }
  }
}

/** « agent4-analyse-risques » → « Agent 4 ». */
export function shortName(slug: AgentSlug): string {
  const number = /^agent(\d+)/.exec(slug)?.[1];
  return number ? `Agent ${number}` : slug;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const STATE_LABELS: Record<WorkflowState, string> = {
  blocked: "Bloqué",
  ready: "Prêt",
  produced: "À valider",
  validated: "Validé",
  skipped: "Sans objet",
};

export const STATE_ICONS: Record<WorkflowState, string> = {
  blocked: "⏸",
  ready: "▶",
  produced: "🔄",
  validated: "✅",
  skipped: "—",
};
