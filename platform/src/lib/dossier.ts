import "server-only";

import { brand } from "@/config/brand";
import type { AgentSlug } from "@/lib/agents";
import { type JournalEntry } from "@/lib/outputs";
import { readProjectContext } from "@/lib/projects";
import { type UsageTotals, cacheHitRate, estimateCost, readUsage, totals } from "@/lib/usage";
import { type VigilancePoint, readVigilance } from "@/lib/vigilance";
import { buildWorkflow, formatDateTime, shortName } from "@/lib/workflow";

/**
 * Dossier de traçabilité : ce qui accompagne un livrable signé.
 *
 * L'écran `/audit` sert au pilotage courant. Un livrable signé demande autre
 * chose : un document figé qui dit qui a validé quoi, quand, sur quelle
 * version, quelles hypothèses ont été acceptées, quelles étapes ont été
 * sorties du périmètre et pour quel motif. C'est ce que produit ce module,
 * sous une forme lisible à l'écran comme au format texte.
 */

export interface DossierAgent {
  slug: AgentSlug;
  name: string;
  state: string;
  validatedAt: string | null;
  validatedBy: string | null;
  /** Motif de sortie de périmètre, le cas échéant. */
  notApplicable: { reason: string; at: string; by: string } | null;
  override: { reason: string; at: string; by: string } | null;
  vigilance: VigilancePoint[];
  files: string[];
  journal: JournalEntry[];
}

export interface Dossier {
  clientId: string;
  projectId: string;
  title: string;
  sharedParameterPrefix: string;
  studio: string;
  generatedAt: string;
  agents: DossierAgent[];
  usage: UsageTotals;
  /**
   * Modèles ayant réellement produit le dossier. Tous les agents ne tournent
   * pas sur le même palier : le signataire doit pouvoir le lire, pas le
   * supposer.
   */
  models: string[];
  cost: string | null;
  /** Réserves qui doivent sauter aux yeux du signataire. */
  reserves: string[];
}

export async function buildDossier(clientId: string, projectId: string): Promise<Dossier> {
  const [snapshot, context, usageEntries] = await Promise.all([
    buildWorkflow(clientId, projectId),
    readProjectContext(clientId, projectId),
    readUsage(clientId, projectId),
  ]);

  const agents: DossierAgent[] = await Promise.all(
    snapshot.nodes.map(async (node) => {
      const vigilance = await readVigilance(clientId, projectId, node.agent);
      return {
        slug: node.agent.slug,
        name: node.agent.prettyName,
        state: node.state,
        validatedAt: node.status?.validated_at ?? null,
        validatedBy: node.status?.validated_by ?? null,
        notApplicable: node.status?.not_applicable?.active
          ? {
              reason: node.status.not_applicable.reason,
              at: node.status.not_applicable.at,
              by: node.status.not_applicable.by,
            }
          : null,
        override: node.status?.override?.active
          ? {
              reason: node.status.override.reason,
              at: node.status.override.at,
              by: node.status.override.by,
            }
          : null,
        vigilance: vigilance.points,
        files: node.files.map((file) => file.name),
        journal: node.status?.journal ?? [],
      };
    }),
  );

  const usage = totals(usageEntries);

  return {
    clientId,
    projectId,
    title: context.ref.title,
    sharedParameterPrefix: context.sharedParameterPrefix,
    studio: brand.studioName,
    generatedAt: new Date().toISOString(),
    agents,
    usage,
    models: [...new Set(usageEntries.map((entry) => entry.model))].sort(),
    cost: estimateCost(usage, brand.modelPricing),
    reserves: collectReserves(agents, snapshot.nodes.length, context.documents),
  };
}

/**
 * Ce qui limite la portée du dossier. Rassemblé en tête pour que le signataire
 * ne l'apprenne pas en page quatre.
 */
function collectReserves(
  agents: DossierAgent[],
  total: number,
  documents: { label: string; present: boolean }[],
): string[] {
  const reserves: string[] = [];

  const horsPerimetre = agents.filter((agent) => agent.notApplicable);
  if (horsPerimetre.length > 0) {
    reserves.push(
      `${horsPerimetre.length} étape(s) sortie(s) du périmètre : ` +
        horsPerimetre.map((agent) => shortName(agent.slug)).join(", ") +
        ". Les livrables correspondants ne sont pas produits.",
    );
  }

  const contournements = agents.filter((agent) => agent.override);
  if (contournements.length > 0) {
    reserves.push(
      `${contournements.length} contournement(s) de la chaîne : ` +
        contournements.map((agent) => shortName(agent.slug)).join(", ") +
        ". Ces agents ont travaillé sur des entrées non validées.",
    );
  }

  const nonValides = agents.filter(
    (agent) => agent.state !== "validated" && agent.state !== "skipped",
  );
  if (nonValides.length > 0) {
    reserves.push(
      `${nonValides.length} étape(s) sur ${total} non validée(s) : ` +
        nonValides.map((agent) => shortName(agent.slug)).join(", ") +
        ". Le dossier est incomplet.",
    );
  }

  const arbitres = agents.flatMap((agent) =>
    agent.vigilance.filter((point) => point.verdict === "arbitrated"),
  );
  if (arbitres.length > 0) {
    reserves.push(
      `${arbitres.length} hypothèse(s) arbitrée(s) par le projeteur — voir le détail par étape.`,
    );
  }

  const manquants = documents.filter((document) => !document.present);
  if (manquants.length > 0) {
    reserves.push(
      `${manquants.length} document(s) de contexte absent(s) : ` +
        manquants.map((document) => document.label).join(", ") +
        ". Les agents ont travaillé sans.",
    );
  }

  return reserves;
}

/** Rendu texte du dossier, pour archivage à côté du livrable. */
export function toMarkdown(dossier: Dossier): string {
  const lines: string[] = [
    `# Dossier de traçabilité — ${dossier.title}`,
    "",
    `- **Bureau d'études** : ${dossier.studio}`,
    `- **Projet** : \`${dossier.clientId}/${dossier.projectId}\``,
    `- **Préfixe paramètres partagés** : \`${dossier.sharedParameterPrefix}\``,
    `- **Édité le** : ${formatDateTime(dossier.generatedAt)}`,
    "",
  ];

  lines.push("## Réserves", "");
  if (dossier.reserves.length === 0) {
    lines.push("Aucune. Les onze étapes sont validées, sans contournement ni réduction de périmètre.", "");
  } else {
    for (const reserve of dossier.reserves) lines.push(`- ${reserve}`);
    lines.push("");
  }

  lines.push("## Étapes", "");
  for (const agent of dossier.agents) {
    lines.push(`### ${agent.name}`, "");

    if (agent.notApplicable) {
      lines.push(
        `**Hors périmètre** — ${agent.notApplicable.reason}`,
        `_Décidé par ${agent.notApplicable.by}, le ${formatDateTime(agent.notApplicable.at)}._`,
        "",
      );
      continue;
    }

    lines.push(
      agent.validatedAt
        ? `**Validé** par ${agent.validatedBy} le ${formatDateTime(agent.validatedAt)}.`
        : `**Non validé** — état : ${agent.state}.`,
      "",
    );

    if (agent.override) {
      lines.push(
        `> **Contournement** — ${agent.override.reason}`,
        `> _${agent.override.by}, le ${formatDateTime(agent.override.at)}._`,
        "",
      );
    }

    if (agent.files.length > 0) {
      lines.push(`Livrables : ${agent.files.map((file) => `\`${file}\``).join(", ")}`, "");
    }

    if (agent.vigilance.length > 0) {
      lines.push("| Point de vigilance | Réponse | Motif |", "|---|---|---|");
      for (const point of agent.vigilance) {
        lines.push(
          `| ${escapeCell(point.statement)} | ${VERDICTS[point.verdict]} | ${escapeCell(point.comment ?? "—")} |`,
        );
      }
      lines.push("");
    }
  }

  const hits = cacheHitRate(dossier.usage);

  lines.push(
    "## Consommation",
    "",
    `${dossier.usage.calls} appel(s) au modèle · ` +
      `${dossier.usage.input_tokens.toLocaleString("fr-FR")} jetons en entrée · ` +
      `${dossier.usage.output_tokens.toLocaleString("fr-FR")} en sortie` +
      (dossier.cost ? ` · coût estimé ${dossier.cost}` : ""),
    "",
  );

  if (dossier.models.length > 0) {
    lines.push(
      `Modèle(s) : ${dossier.models.map((model) => `\`${model}\``).join(", ")}.`,
      "",
    );
  }

  if (hits !== null) {
    lines.push(
      `Cache de prompt : ${Math.round(hits * 100)} % des jetons d'entrée servis par le cache, ` +
        `${dossier.usage.cache_write_tokens.toLocaleString("fr-FR")} écrits pour l'alimenter.`,
      "",
    );
  }

  return lines.join("\n");
}

const VERDICTS: Record<VigilancePoint["verdict"], string> = {
  pending: "**non tranché**",
  accepted: "Accepté",
  arbitrated: "Arbitré",
  to_correct: "**à corriger**",
};

function escapeCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ");
}
