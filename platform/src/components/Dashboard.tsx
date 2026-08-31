import Link from "next/link";

import { Lamp, StateLabel } from "@/components/StateBadge";
import type { AgentNode, WorkflowSnapshot } from "@/lib/workflow";

/**
 * Tableau de signalisation des 11 voies.
 *
 * La chaîne se lit comme un synoptique : un rail vertical, un voyant par voie,
 * et l'état en clair à droite. La seule bifurcation réelle du graphe — les
 * voies 08 à 10, qui se libèrent ensemble dès la voie 07 validée — est
 * annoncée là où elle se produit, parce que c'est une information de conduite,
 * pas un ornement.
 */

/** Voies parallélisables : elles ne dépendent que de l'adressage. */
const PARALLELES = new Set(["agent8-livrables", "agent9-synoptiques", "agent10-calculs"]);

export function Dashboard({ snapshot }: { snapshot: WorkflowSnapshot }) {
  const { nodes, progress } = snapshot;

  return (
    <section className="plaque">
      <header className="arete flex flex-wrap items-baseline gap-x-8 gap-y-3 border-b px-5 py-4">
        <h2 className="gravure text-sm">Chaîne SSI</h2>

        <p className="faible text-xs">
          {progress.validated} voie{progress.validated > 1 ? "s" : ""} validée
          {progress.validated > 1 ? "s" : ""} sur {progress.total}
          {progress.produced > 0 ? ` · ${progress.produced} à valider` : ""}
          {progress.blocked > 0 ? ` · ${progress.blocked} bloquée${progress.blocked > 1 ? "s" : ""}` : ""}
        </p>

        {/* Une validation caduque n'a aucun état propre : la voie reste verte
            alors que son amont a bougé. Sans ce compteur, elle passe inaperçue. */}
        {progress.vigilancePending > 0 ? (
          <p className="flex items-center gap-2 text-xs">
            <span aria-hidden className="voyant text-essai" />
            <span className="gravure text-essai text-[0.625rem]">
              {progress.vigilancePending} point{progress.vigilancePending > 1 ? "s" : ""} de
              vigilance à trancher
            </span>
          </p>
        ) : null}

        {progress.stale > 0 ? (
          <p className="flex items-center gap-2 text-xs">
            <span aria-hidden className="voyant text-derangement" />
            <span className="gravure text-derangement-ink dark:text-derangement text-[0.625rem]">
              {progress.stale} validation{progress.stale > 1 ? "s" : ""} caduque
              {progress.stale > 1 ? "s" : ""}
            </span>
          </p>
        ) : null}

        {/* Une case par voie, pas une barre de pourcentage : ce qui se compte
            ici, ce sont des voies. */}
        <div className="ml-auto flex gap-1" aria-hidden>
          {nodes.map((node) => (
            <span
              key={node.agent.slug}
              className={`h-1.5 w-4 ${
                node.state === "validated"
                  ? "bg-veille"
                  : node.state === "produced"
                    ? "bg-derangement"
                    : node.state === "ready"
                      ? "bg-essai"
                      : "bg-tole-300 dark:bg-tole-700"
              }`}
            />
          ))}
        </div>
      </header>

      <ol>
        {nodes.map((node, index) => (
          <Voie
            key={node.agent.slug}
            node={node}
            index={index}
            first={index === 0}
            last={index === nodes.length - 1}
            fork={node.agent.slug === "agent8-livrables"}
          />
        ))}
      </ol>

      <p className="faible arete border-t px-5 py-3 text-xs">
        Les dépendances sont lues dans le champ <code className="font-mono">depends_on</code> des
        prompts. Aucune chaîne n&apos;est codée en dur dans la plateforme.
      </p>
    </section>
  );
}

function Voie({
  node,
  index,
  first,
  last,
  fork,
}: {
  node: AgentNode;
  index: number;
  first: boolean;
  last: boolean;
  fork: boolean;
}) {
  const numero = String(node.agent.order).padStart(2, "0");

  return (
    <li className="arete border-b last:border-b-0">
      {fork ? (
        <p className="gravure faible flex items-center gap-3 py-2 pr-5 pl-[4.5rem] text-[0.625rem]">
          <span className="arete flex-none border-t border-dashed" style={{ width: "1.5rem" }} />
          Voies 08 à 10 — libérées ensemble par la voie 07
        </p>
      ) : null}

      <Link
        href={`/agents/${node.agent.slug}`}
        className="hover:bg-tole-100/70 dark:hover:bg-tole-900/50 flex items-center gap-4 px-5 py-3.5 transition-colors"
      >
        <span className="gravure faible w-6 flex-none text-sm tabular-nums">{numero}</span>

        <span
          className={`rail relative flex w-6 flex-none justify-center self-stretch py-1 ${
            first ? "rail-haut" : ""
          } ${last ? "rail-bas" : ""}`}
        >
          {/* Le rail passe derrière le voyant, comme une boucle traverse un point. */}
          <span className="relative flex items-center">
            <Lamp state={node.state} delayMs={index * 45} />
          </span>
        </span>

        <span className="min-w-0 flex-1">
          <span className="gravure block text-[0.9375rem] leading-tight">
            {node.agent.prettyName.replace(/^Agent \d+ — /, "")}
          </span>
          <span className="faible mt-0.5 block font-mono text-[0.6875rem]">
            {node.summary ?? node.agent.produces}
          </span>
        </span>

        <span className="faible hidden max-w-72 flex-1 text-xs md:block">{node.reason}</span>

        {node.viaOverride ? (
          <span className="gravure text-alarme-ink dark:text-alarme text-[0.625rem]">Contourné</span>
        ) : null}

        <StateLabel state={node.state} />
      </Link>
    </li>
  );
}
