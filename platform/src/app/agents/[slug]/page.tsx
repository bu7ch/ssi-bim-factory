import Link from "next/link";
import { notFound } from "next/navigation";

import { AgentChat } from "@/components/AgentChat";
import { AgentControls } from "@/components/AgentControls";
import { OutputHistory } from "@/components/OutputHistory";
import { OutputViewer } from "@/components/OutputViewer";
import { RevitBridge } from "@/components/RevitBridge";
import { VigilanceGate } from "@/components/VigilanceGate";
import { StateBadge } from "@/components/StateBadge";
import { ACTIVE_SLUGS, PRETTY_NAMES, getAgent, isAgentSlug } from "@/lib/agents";
import { bridgeOperationStates } from "@/lib/bridge";
import { EXTENSION_EXPORTS } from "@/lib/imports";
import { readConversation } from "@/lib/chat";
import { traceSize } from "@/lib/outputs";
import { readHistory } from "@/lib/history";
import { blocksValidation, readVigilance } from "@/lib/vigilance";
import { hasDemoData, isDemoMode, modelFor } from "@/lib/dataSources";
import { readProjectContext } from "@/lib/projects";
import { readActiveProject } from "@/lib/session";
import { formatDateTime, shortName } from "@/lib/workflow";
import { buildWorkflow } from "@/lib/workflow";

export const dynamic = "force-dynamic";

/**
 * Ce qu'on expédie au navigateur pour survoler une sortie. Au-delà, le
 * fichier s'exporte : une spécification de plusieurs centaines d'équipements
 * n'a pas à traverser le réseau pour être aperçue.
 */
const PREVIEW_BYTES = 8_192;

export function generateStaticParams() {
  return ACTIVE_SLUGS.map((slug) => ({ slug }));
}

export default async function AgentPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const { slug } = await params;
  if (!isAgentSlug(slug)) notFound();

  const active = await readActiveProject();
  if (!active) notFound();

  const [snapshot, context] = await Promise.all([
    buildWorkflow(active.clientId, active.projectId),
    readProjectContext(active.clientId, active.projectId),
  ]);

  const node = snapshot.nodes.find((candidate) => candidate.agent.slug === slug);
  if (!node) notFound();

  const { agent } = node;
  const demoMode = isDemoMode();
  const definition = await getAgent(slug);

  const requested = Number.parseInt((await searchParams).v ?? "", 10);
  const [conversation, history, vigilance, trace, bridgeOperations] = await Promise.all([
    readConversation(active.clientId, active.projectId, definition),
    readHistory(
      active.clientId,
      active.projectId,
      definition,
      Number.isFinite(requested) ? requested : undefined,
    ),
    readVigilance(active.clientId, active.projectId, definition),
    traceSize(active.clientId, active.projectId, definition),
    bridgeOperationStates(active.clientId, active.projectId, slug),
  ]);

  const bloquants = blocksValidation(vigilance);

  return (
    <div className="space-y-6">
      <nav className="faible text-sm">
        <Link href="/" className="hover:underline">
          Tableau de bord
        </Link>
        {" / "}
        {context.ref.title}
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="gravure text-2xl leading-none">{agent.prettyName}</h1>
          <p className="faible mt-1 max-w-3xl text-sm">{agent.description}</p>
        </div>
        <StateBadge state={node.state} />
      </header>

      {node.staleBy.length > 0 ? (
        <p className="plaque arete flex flex-wrap items-baseline gap-x-2 gap-y-1 border px-4 py-3 text-sm">
          <span aria-hidden className="voyant text-derangement self-center" />
          <span className="gravure text-derangement-ink dark:text-derangement text-xs">
            Validation caduque
          </span>
          <span className="faible">
            {node.staleBy.map(shortName).join(", ")}{" "}
            {node.staleBy.length > 1 ? "ont été réexécutés" : "a été réexécuté"} après votre
            validation. Comparez les versions avant de vous appuyer sur cette sortie.
          </span>
          {node.staleBy.map((dependency) => (
            <Link
              key={dependency}
              href={`/agents/${dependency}#historique`}
              className="hover:underline"
            >
              écart de {shortName(dependency)} →
            </Link>
          ))}
        </p>
      ) : null}

      {node.staleImports.length > 0 ? (
        <p className="plaque arete flex flex-wrap items-baseline gap-x-2 gap-y-1 border px-4 py-3 text-sm">
          <span aria-hidden className="voyant text-derangement self-center" />
          <span className="gravure text-derangement-ink dark:text-derangement text-xs">
            Validation caduque
          </span>
          <span className="faible">
            Nouveau relevé importé après votre validation :{" "}
            {node.staleImports
              .map((exportId) => EXTENSION_EXPORTS[exportId]?.button ?? exportId)
              .join(", ")}
            . Relancez l&apos;agent ou confirmez que sa sortie tient toujours.
          </span>
        </p>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-3">
        <Fact label="Dépend de">
          {agent.dependsOn.length === 0
            ? "Aucun agent amont — point d'entrée de la chaîne"
            : agent.dependsOn.map((dependency) => (
                <Link
                  key={dependency}
                  href={`/agents/${dependency}`}
                  className={`mr-2 inline-block hover:underline ${
                    node.blockedBy.includes(dependency) ? "text-alarme-ink dark:text-alarme" : ""
                  }`}
                >
                  {shortName(dependency)}
                </Link>
              ))}
        </Fact>

        <Fact label="Débloque">
          {node.unlocks.length === 0
            ? "Dernier maillon de la chaîne"
            : node.unlocks.map((dependent) => (
                <Link
                  key={dependent}
                  href={`/agents/${dependent}`}
                  className="mr-2 inline-block hover:underline"
                >
                  {shortName(dependent)}
                </Link>
              ))}
        </Fact>

        <Fact label="Écrit dans">
          <code className="font-mono text-xs">{agent.produces}</code>
        </Fact>
      </section>

      <section className="plaque p-5">
        <h2 className="gravure text-sm">Exécution</h2>
        <p className="faible mt-1 mb-4 text-sm">
          {demoMode
            ? hasDemoData(active.projectId, agent.slug)
              ? "Mode démonstration : la sortie est une réponse pré-écrite décrivant le projet de démonstration."
              : "Mode démonstration : aucune réponse pré-écrite pour ce projet."
            : `Mode réel : le prompt part à ${modelFor(definition)} avec le contexte projet et les sorties amont validées.`}
        </p>

        <AgentControls
          clientId={active.clientId}
          projectId={active.projectId}
          slug={agent.slug}
          state={node.state}
          canRun={node.canRun}
          blockedByLabel={node.blockedBy.map(shortName).join(", ")}
          hasOutputs={node.files.length > 0}
          steps={agent.ui.steps}
          scenarios={readScenarios(node.files)}
          demoMode={demoMode}
          vigilanceBloquants={bloquants.length}
          notApplicableReason={node.status?.not_applicable?.reason ?? null}
        />
      </section>

      <VigilanceGate
        clientId={active.clientId}
        projectId={active.projectId}
        slug={agent.slug}
        points={vigilance.points}
      />

      <AgentChat
        clientId={active.clientId}
        projectId={active.projectId}
        slug={agent.slug}
        agentName={agent.prettyName}
        messages={conversation.messages}
        demoMode={demoMode}
      />

      <section className="plaque p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="gravure text-sm">Sorties</h2>
          {agent.slug === "agent11-controle-qualite" && node.files.length > 0 ? (
            <Link href="/audit" className="text-sm hover:underline">
              Voir le rapport d&apos;audit détaillé →
            </Link>
          ) : null}
        </div>
        <div className="mt-4">
          <OutputViewer
            clientId={active.clientId}
            projectId={active.projectId}
            slug={agent.slug}
            files={node.files.map((file) => ({
              name: file.name,
              preview: file.raw.slice(0, PREVIEW_BYTES),
              truncated: file.raw.length > PREVIEW_BYTES,
              bytes: file.bytes,
            }))}
          />
        </div>
      </section>

      {bridgeOperations.length > 0 ? (
        <RevitBridge
          clientId={active.clientId}
          projectId={active.projectId}
          slug={agent.slug}
          validated={node.status?.ready_for_next_agent === true}
          operations={bridgeOperations}
        />
      ) : null}

      {trace !== null ? (
        <section className="plaque flex flex-wrap items-baseline gap-x-4 gap-y-2 p-5">
          <h2 className="gravure text-sm">Réponse brute du modèle</h2>
          <p className="faible max-w-prose text-sm">
            Ce que l&apos;agent a répondu, mot pour mot — {(trace / 1024).toFixed(1)} ko. Archivée
            comme trace, transmise à aucun agent aval : le JSON qu&apos;elle contient est déjà dans
            les fichiers ci-dessus.
          </p>
          <a
            href={`/api/export?client=${encodeURIComponent(active.clientId)}&project=${encodeURIComponent(
              active.projectId,
            )}&agent=${encodeURIComponent(agent.slug)}&file=_agent_response.md`}
            download
            className="gravure arete ml-auto border px-3 py-2 text-[0.6875rem]"
          >
            Télécharger
          </a>
        </section>
      ) : null}

      <OutputHistory
        slug={agent.slug}
        versions={history.versions}
        comparison={history.comparison}
      />

      {node.status && node.status.journal.length > 0 ? (
        <section className="plaque p-5">
          <h2 className="gravure text-sm">Journal de validation</h2>
          <p className="faible mt-1 text-sm">
            Audit trail du projet — qui a validé quoi, quand, avec quels contournements.
          </p>
          <ol className="mt-4 space-y-2">
            {[...node.status.journal].reverse().map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="arete border-l-2 py-1 pl-3 text-sm">
                <span className="faible font-mono text-xs">{formatDateTime(entry.at)}</span>
                <span className="gravure mx-2 text-[0.6875rem]">{JOURNAL_LABELS[entry.action]}</span>
                <span className="faible">{entry.by}</span>
                {entry.detail ? <p className="faible mt-0.5 text-xs">{entry.detail}</p> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <details className="plaque p-5">
        <summary className="gravure cursor-pointer text-sm">
          Prompt de l&apos;agent (lecture seule)
        </summary>
        <p className="faible mt-2 text-sm">
          Source : <code className="font-mono">.claude/agents/{agent.slug}.md</code> · modèle{" "}
          <code className="font-mono">{agent.model}</code> · outils{" "}
          <code className="font-mono">{agent.tools.join(", ") || "—"}</code>. Le fichier est relu à
          chaque requête : l&apos;éditer suffit à changer le comportement de l&apos;agent.
        </p>
        <Link
          href={`/agents/${agent.slug}/prompt`}
          className="gravure arete mt-4 inline-block border px-3 py-2 text-[0.6875rem] hover:underline"
        >
          Lire le prompt ({(agent.prompt.length / 1024).toFixed(0)} ko) →
        </Link>
      </details>
    </div>
  );
}

const JOURNAL_LABELS: Record<string, string> = {
  produced: "Sortie produite",
  validated: "Validée",
  invalidated: "Validation retirée",
  vigilance: "Point de vigilance tranché",
  skipped: "Déclaré sans objet",
  unskipped: "Remis au périmètre",
  override: "Chaîne court-circuitée",
  reset: "Réinitialisée",
  executed: "Exécutée dans Revit",
};

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="plaque p-4">
      <h3 className="gravure faible text-[0.625rem]">{label}</h3>
      <div className="mt-2 text-sm">{children}</div>
    </div>
  );
}

/** Scénarios topologiques proposés par la phase A de l'Agent 6. */
function readScenarios(files: { name: string; json: unknown }[]): { id: string; label: string }[] {
  const source = files.find((file) => file.name === "topology_scenarios.json")?.json;
  if (!source || typeof source !== "object") return [];

  const scenarios = (source as Record<string, unknown>)["topology_scenarios"];
  if (!Array.isArray(scenarios)) return [];

  return scenarios.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const scenario = entry as Record<string, unknown>;
    const id = scenario["scenario_id"];
    if (typeof id !== "string") return [];
    return [{ id, label: String(scenario["label"] ?? PRETTY_NAMES["agent6-cablage"]) }];
  });
}
