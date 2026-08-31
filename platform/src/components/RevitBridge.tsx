"use client";

import { useActionState } from "react";

import { type ActionState, executeInRevitAction } from "@/app/actions";
import type { BridgeReport } from "@/lib/bridge";

/**
 * Exécution des spécifications d'un agent dans la maquette ouverte.
 *
 * Deux boutons par opération, et l'ordre compte : l'essai à blanc d'abord. Il
 * résout tout — familles, gabarits, contours de locaux, doublons — et rend le
 * même rapport sans ouvrir la moindre transaction. Une écriture de maquette ne
 * se lance pas à l'aveugle.
 *
 * Le panneau ne sonde pas le pont au chargement de la page. Une sonde qui
 * échoue coûte son délai d'attente à chaque affichage, pour une information
 * que le premier essai à blanc donne mieux et plus tard.
 */

const IDLE: ActionState = { ok: true, message: "" };

const BOUTON = "gravure px-4 py-2 text-[0.6875rem] transition-colors disabled:opacity-35";

export interface BridgeOperationView {
  operation: string;
  label: string;
  description: string;
  writes: boolean;
  /** Les spécifications que le script attend sont-elles sur le disque ? */
  ready: boolean;
  /** Ce que l'opération rapporte de la maquette, quand elle en rapporte. */
  produces: string | null;
  /** Dernier rapport d'exécution de cette opération. */
  report: BridgeReport | null;
}

export interface RevitBridgeProps {
  clientId: string;
  projectId: string;
  slug: string;
  /** Le projeteur a-t-il validé la sortie de cet agent ? */
  validated: boolean;
  operations: BridgeOperationView[];
}

export function RevitBridge(props: RevitBridgeProps) {
  return (
    <section className="plaque p-5">
      <h2 className="gravure text-sm">Exécution dans Revit</h2>
      <p className="faible mt-1 max-w-prose text-sm">
        Le pont s&apos;adresse à la maquette ouverte sur ce poste. L&apos;essai à blanc vérifie
        tout sans rien écrire — c&apos;est le premier clic, et le seul sans conséquence.
      </p>

      <div className="mt-4 space-y-4">
        {props.operations.map((operation) => (
          <Operation
            key={operation.operation}
            clientId={props.clientId}
            projectId={props.projectId}
            slug={props.slug}
            validated={props.validated}
            operation={operation}
          />
        ))}
      </div>
    </section>
  );
}

function Operation({
  clientId,
  projectId,
  slug,
  validated,
  operation,
}: {
  clientId: string;
  projectId: string;
  slug: string;
  validated: boolean;
  operation: BridgeOperationView;
}) {
  const [result, action, pending] = useActionState(executeInRevitAction, IDLE);

  return (
    <div className="arete border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="gravure text-xs">{operation.label}</h3>
        <span className="faible font-mono text-[0.6875rem]">
          {operation.writes ? "écrit dans la maquette" : "lecture seule"}
        </span>
      </div>
      <p className="faible mt-1 max-w-prose text-sm">{operation.description}</p>

      <form action={action} className="mt-3 space-y-3">
        <input type="hidden" name="clientId" value={clientId} />
        <input type="hidden" name="projectId" value={projectId} />
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="operation" value={operation.operation} />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            name="dryRun"
            value="1"
            disabled={!operation.ready || pending}
            className={`${BOUTON} arete hover:bg-tole-100 dark:hover:bg-tole-900 border`}
          >
            {pending ? "…" : "Essai à blanc"}
          </button>

          <button
            type="submit"
            name="dryRun"
            value="0"
            disabled={!operation.ready || pending}
            className={`${BOUTON} bg-essai hover:bg-essai-ink text-white`}
          >
            {pending ? "Exécution…" : operation.label}
          </button>

          {operation.produces ? (
            <span className="faible ml-auto font-mono text-[0.6875rem]">
              rapporte {operation.produces}
            </span>
          ) : null}
        </div>

        {!operation.ready ? (
          <p className="faible text-xs">
            Bloqué : la spécification attendue n&apos;est pas produite. Lancez l&apos;agent
            d&apos;abord.
          </p>
        ) : null}

        {/* Rien n'interdit d'exécuter une sortie non validée — le pont n'est pas
            une porte de la chaîne. Mais le signataire doit savoir que ce qui est
            entré dans la maquette n'avait été relu par personne. */}
        {operation.ready && !validated && operation.writes ? (
          <p className="border-l-derangement border-l-2 py-1 pl-3 text-xs">
            Cette sortie n&apos;est pas validée. Vous pouvez l&apos;exécuter, mais la maquette
            portera alors une spécification que personne n&apos;a relue.
          </p>
        ) : null}

        {result.message ? (
          <p
            className={`plaque border-l-2 px-3 py-2 text-xs ${
              result.ok ? "border-l-veille" : "border-l-alarme"
            }`}
          >
            {result.message}
          </p>
        ) : null}
      </form>

      {operation.report ? <Rapport report={operation.report} /> : null}
    </div>
  );
}

function Rapport({ report }: { report: BridgeReport }) {
  return (
    <details className="mt-3">
      <summary className="gravure faible cursor-pointer text-[0.6875rem]">
        Dernier rapport — travail {report.job_id}
        {report.dry_run ? " (essai à blanc)" : ""}
      </summary>

      <p className="faible mt-3 font-mono text-xs">
        {report.created.length} créé(s) · {report.skipped.length} sauté(s) ·{" "}
        {report.failed.length} en échec
        {report.document ? ` · ${report.document.title}` : ""}
      </p>

      {report.failed.length > 0 ? (
        <ul className="mt-3 space-y-1 text-xs">
          {report.failed.map((item) => (
            <li key={`${item.kind}-${item.id}`} className="border-l-alarme border-l-2 pl-3">
              <code className="font-mono">{item.id}</code> — {item.reason ?? "échec sans motif"}
            </li>
          ))}
        </ul>
      ) : null}

      {report.trace.length > 0 ? (
        <pre className="bg-tole-950 text-tole-100 mt-3 max-h-64 overflow-auto p-3 font-mono text-[0.6875rem] leading-relaxed">
          {report.trace.join("\n")}
        </pre>
      ) : null}
    </details>
  );
}
