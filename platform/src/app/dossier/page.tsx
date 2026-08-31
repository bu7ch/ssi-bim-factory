import Link from "next/link";

import { buildDossier } from "@/lib/dossier";
import type { DossierAgent } from "@/lib/dossier";
import { readActiveProject } from "@/lib/session";
import { STATE_LABELS, type WorkflowState, formatDateTime } from "@/lib/workflow";

export const dynamic = "force-dynamic";

/**
 * Dossier de traçabilité, mis en page pour l'impression.
 *
 * Le signataire n'a pas à naviguer : tout tient sur une page continue, les
 * réserves d'abord. Le PDF se fait par l'impression du navigateur — la
 * plateforme n'embarque pas de moteur de rendu.
 */
export default async function DossierPage() {
  const active = await readActiveProject();
  if (!active) {
    return (
      <section className="plaque p-6">
        <h1 className="gravure text-lg">Aucun projet actif</h1>
      </section>
    );
  }

  const dossier = await buildDossier(active.clientId, active.projectId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <nav className="faible text-sm">
          <Link href="/" className="hover:underline">
            Tableau de bord
          </Link>
          {" / Dossier de traçabilité"}
        </nav>
        <a
          href="/api/dossier"
          className="gravure arete border px-4 py-2 text-[0.6875rem] hover:underline"
        >
          Télécharger en markdown
        </a>
      </div>

      <header className="plaque p-6">
        <p className="gravure faible text-[0.625rem]">Dossier de traçabilité</p>
        <h1 className="gravure mt-1 text-2xl leading-none">{dossier.title}</h1>
        <dl className="faible mt-4 grid gap-x-8 gap-y-1 font-mono text-xs sm:grid-cols-2">
          <Ligne label="Bureau d'études">{dossier.studio}</Ligne>
          <Ligne label="Projet">
            {dossier.clientId}/{dossier.projectId}
          </Ligne>
          <Ligne label="Préfixe paramètres">{dossier.sharedParameterPrefix}</Ligne>
          <Ligne label="Édité le">{formatDateTime(dossier.generatedAt)}</Ligne>
        </dl>
      </header>

      <section className="plaque p-5">
        <h2 className="gravure text-sm">Réserves</h2>
        {dossier.reserves.length === 0 ? (
          <p className="mt-3 flex items-center gap-2 text-sm">
            <span aria-hidden className="voyant text-veille" />
            Aucune. Toutes les étapes sont validées, sans contournement ni réduction de périmètre.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {dossier.reserves.map((reserve) => (
              <li key={reserve} className="flex items-baseline gap-2 text-sm">
                <span aria-hidden className="voyant text-derangement self-center" />
                <span>{reserve}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="plaque">
        <h2 className="gravure arete border-b px-5 py-4 text-sm">Étapes</h2>
        <ol>
          {dossier.agents.map((agent) => (
            <Etape key={agent.slug} agent={agent} />
          ))}
        </ol>
      </section>

      <section className="plaque p-5">
        <h2 className="gravure text-sm">Consommation du modèle</h2>
        <p className="mt-2 text-sm">
          {dossier.usage.calls} appel{dossier.usage.calls > 1 ? "s" : ""} ·{" "}
          {dossier.usage.input_tokens.toLocaleString("fr-FR")} jetons en entrée ·{" "}
          {dossier.usage.output_tokens.toLocaleString("fr-FR")} en sortie
          {dossier.cost ? ` · coût estimé ${dossier.cost}` : ""}
        </p>
        {!dossier.cost ? (
          <p className="faible mt-1 text-xs">
            Aucun tarif configuré : renseignez <code className="font-mono">modelPricing</code> dans{" "}
            <code className="font-mono">src/config/brand.ts</code> pour chiffrer le dossier.
          </p>
        ) : null}

        {dossier.usage.byAgent.length > 0 ? (
          <ul className="faible mt-3 space-y-1 font-mono text-xs">
            {dossier.usage.byAgent.map((entry) => (
              <li key={entry.agent}>
                {entry.agent} — {entry.calls} appel(s),{" "}
                {(entry.input_tokens + entry.output_tokens).toLocaleString("fr-FR")} jetons
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}

function Etape({ agent }: { agent: DossierAgent }) {
  return (
    <li className="arete border-t px-5 py-4 first:border-t-0">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className="gravure text-xs">{agent.name}</h3>
        <span className="faible text-xs">
          {agent.notApplicable
            ? "Hors périmètre"
            : agent.validatedAt
              ? `Validé par ${agent.validatedBy} le ${formatDateTime(agent.validatedAt)}`
              : STATE_LABELS[agent.state as WorkflowState]}
        </span>
      </div>

      {agent.notApplicable ? (
        <p className="mt-1.5 text-sm">
          {agent.notApplicable.reason}
          <span className="faible">
            {" "}
            — {agent.notApplicable.by}, le {formatDateTime(agent.notApplicable.at)}
          </span>
        </p>
      ) : null}

      {agent.override ? (
        <p className="arete mt-2 border-l-2 py-1 pl-3 text-sm">
          <span className="gravure text-alarme-ink dark:text-alarme text-[0.625rem]">
            Contournement —{" "}
          </span>
          {agent.override.reason}
          <span className="faible">
            {" "}
            ({agent.override.by}, le {formatDateTime(agent.override.at)})
          </span>
        </p>
      ) : null}

      {agent.vigilance.length > 0 ? (
        <ul className="mt-3 space-y-1.5">
          {agent.vigilance.map((point) => (
            <li key={point.id} className="text-sm">
              <span className="gravure faible mr-2 text-[0.5625rem]">
                {point.verdict === "accepted"
                  ? "ACCEPTÉ"
                  : point.verdict === "arbitrated"
                    ? "ARBITRÉ"
                    : point.verdict === "to_correct"
                      ? "À CORRIGER"
                      : "NON TRANCHÉ"}
              </span>
              {point.statement}
              {point.comment ? <span className="faible"> — {point.comment}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}

      {agent.files.length > 0 ? (
        <p className="faible mt-2 font-mono text-[0.6875rem]">{agent.files.join(" · ")}</p>
      ) : null}
    </li>
  );
}

function Ligne({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="gravure text-[0.625rem]">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
