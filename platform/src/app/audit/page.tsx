import Link from "next/link";

import {
  type AuditCheck,
  type CorrectionStep,
  AUDIT_SLUG,
  readAudit,
  triangularRows,
} from "@/lib/audit";
import { readActiveProject } from "@/lib/session";
import { formatDateTime } from "@/lib/workflow";

export const dynamic = "force-dynamic";

/**
 * Rapport de l'Agent 11 — dernier rempart avant livraison client.
 *
 * Affichage dédié : décision binaire, contrôle triangulaire central du §14,
 * plan de correction pointant vers les agents à relancer, historique des
 * audits horodatés.
 */
export default async function AuditPage() {
  const active = await readActiveProject();
  if (!active) {
    return <p className="faible">Aucun projet actif.</p>;
  }

  const { report, history } = await readAudit(active.clientId, active.projectId);

  if (!report) {
    return (
      <section className="plaque p-6">
        <h1 className="gravure text-lg">Aucun audit disponible</h1>
        <p className="faible mt-2 text-sm">
          L&apos;Agent 11 n&apos;a pas encore produit de rapport pour {active.projectId}. Il consomme
          les sorties de tous les agents amont et refuse de démarrer sur une chaîne incomplète.
        </p>
        <Link href={`/agents/${AUDIT_SLUG}`} className="mt-4 inline-block text-sm hover:underline">
          Aller à l&apos;Agent 11 →
        </Link>
      </section>
    );
  }

  const ready = report.summary?.delivery_readiness === "READY";
  const rows = triangularRows(report);
  const blocking = report.checks.filter(
    (check) => check.status === "failed" && check.severity === "blocking",
  );
  const nonBlocking = report.checks.filter(
    (check) => check.status === "failed" && check.severity !== "blocking",
  );
  const passed = report.checks.filter((check) => check.status === "passed");
  // Un contrôle qui n'a pas tourné n'est ni conforme ni en échec. Le laisser
  // hors des trois listes le ferait disparaître de la page — c'est-à-dire
  // exactement l'effet qu'il ne doit pas avoir.
  const notExecuted = report.checks.filter((check) => check.status === "not_executed");

  return (
    <div className="space-y-6">
      <header>
        <h1 className="gravure text-2xl leading-none">Contrôle qualité — Agent 11</h1>
        <p className="faible mt-1 text-sm">
          {report.audit_metadata?.project ?? active.projectId} · audit du{" "}
          {report.audit_metadata?.audit_date ?? "—"} · portée{" "}
          {report.audit_metadata?.audit_scope ?? "—"}
        </p>
      </header>

      {/* La décision de livraison est l'élément le plus fort de la page. Deux
          porteurs suffisent : le voyant et le fond teinté. Une barre latérale
          en plus ne dirait rien de nouveau. */}
      <section
        className={`arete flex gap-4 border px-5 py-4 ${
          ready ? "bg-veille/10" : "bg-alarme/10"
        }`}
      >
        <span
          aria-hidden
          className={`voyant allumage mt-1.5 flex-none ${ready ? "text-veille" : "text-alarme"}`}
        />
        <div>
          <p
            className={`gravure text-xl leading-none ${
              ready ? "text-veille-ink dark:text-veille" : "text-alarme-ink dark:text-alarme"
            }`}
          >
            {ready ? "READY — livraison possible" : "NOT_READY — corrections requises"}
          </p>
          <p className="mt-2 text-sm">{report.summary?.delivery_readiness_reason}</p>
          <p className="faible mt-3 font-mono text-xs">
            {report.summary?.total_checks_executed ?? report.checks.length} contrôles ·{" "}
            {report.summary?.checks_passed ?? passed.length} passés ·{" "}
            {report.summary?.checks_failed_blocking ?? blocking.length} bloquants ·{" "}
            {report.summary?.checks_failed_non_blocking ?? nonBlocking.length} non bloquants
            {notExecuted.length > 0 ? ` · ${notExecuted.length} non exécutés` : ""}
          </p>
        </div>
      </section>

      {rows.length > 0 ? (
        <section className="plaque overflow-hidden">
          <header className="arete border-b px-5 py-4">
            <h2 className="gravure text-sm">Contrôle triangulaire central</h2>
            <p className="faible mt-1 text-sm">
              Quantitatif plans = analyse de risques = synoptiques. Les trois valeurs doivent être
              identiques, par type d&apos;équipement et par bâtiment. Tout écart est bloquant.
            </p>
          </header>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="faible arete border-b text-left text-xs uppercase">
                <tr>
                  <th className="px-5 py-2 font-medium">Type d&apos;équipement</th>
                  <th className="px-3 py-2 font-medium">Bâtiment</th>
                  <th className="px-3 py-2 text-right font-medium">Plans (A8)</th>
                  <th className="px-3 py-2 text-right font-medium">Risques (A4)</th>
                  <th className="px-3 py-2 text-right font-medium">Synoptiques (A9)</th>
                  <th className="px-5 py-2 font-medium">Écart</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={`${row.equipment_type}-${row.building ?? ""}`}
                    className={`arete border-b last:border-b-0 ${
                      row.match ? "" : "bg-alarme/8"
                    }`}
                  >
                    <td className="px-5 py-2 font-mono text-xs">{row.equipment_type}</td>
                    <td className="px-3 py-2">{row.building ?? "—"}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{row.quantity_plans_agent8}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {row.quantity_risk_analysis_agent4}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {row.quantity_synoptics_agent9}
                    </td>
                    <td className="px-5 py-2">
                      {row.match ? (
                        <span className="text-veille-ink dark:text-veille">cohérent</span>
                      ) : (
                        <span className="text-alarme-ink dark:text-alarme">
                          {Object.entries(row.delta ?? {})
                            .map(([key, ids]) => `${key} : ${ids.join(", ")}`)
                            .join(" · ") || "divergence"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {blocking.length > 0 ? <CheckList title="Écarts bloquants" checks={blocking} tone="alarme" /> : null}
      {nonBlocking.length > 0 ? (
        <CheckList title="Écarts non bloquants" checks={nonBlocking} tone="derangement" />
      ) : null}
      {notExecuted.length > 0 ? (
        <CheckList
          title="Contrôles non exécutés"
          checks={notExecuted}
          tone="derangement"
          note="Ces contrôles n'ont pas pu tourner. Ce ne sont pas des contrôles réussis : tant qu'ils n'ont pas été exécutés, le dossier n'est pas complet."
        />
      ) : null}

      {report.correction_plan ? (
        <section className="plaque p-5">
          <h2 className="gravure text-sm">Plan de correction</h2>
          <p className="faible mt-1 text-sm">
            L&apos;Agent 11 ne corrige rien et ne relance aucun agent. Le projeteur pilote.
          </p>

          <CorrectionList
            label="Priorité 1 — bloquant"
            steps={report.correction_plan.priority_1_blocking ?? []}
          />
          <CorrectionList
            label="Priorité 2 — non bloquant"
            steps={report.correction_plan.priority_2_non_blocking ?? []}
          />
        </section>
      ) : null}

      {report.warnings && report.warnings.length > 0 ? (
        <section className="plaque p-5">
          <h2 className="gravure text-sm">Réserves de l&apos;audit</h2>
          <ul className="faible mt-3 list-disc space-y-1 pl-5 text-sm">
            {report.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="plaque p-5">
        <h2 className="gravure text-sm">Historique des audits</h2>
        {history.length === 0 ? (
          <p className="faible mt-2 text-sm">Aucun rapport archivé.</p>
        ) : (
          <ul className="mt-3 space-y-1 text-sm">
            {history.map((entry) => (
              <li key={entry.name} className="flex gap-3">
                <span className="faible text-xs">{entry.date ? formatDateTime(entry.date) : "—"}</span>
                <code className="font-mono text-xs">{entry.name}</code>
              </li>
            ))}
          </ul>
        )}
        <p className="faible mt-3 text-xs">
          Chaque exécution produit un rapport horodaté, versionné avec les livrables.
        </p>
      </section>
    </div>
  );
}

function CheckList({
  title,
  checks,
  tone,
  note,
}: {
  title: string;
  checks: AuditCheck[];
  tone: "alarme" | "derangement";
  note?: string;
}) {
  const accent = tone === "alarme" ? "border-l-alarme" : "border-l-derangement";

  return (
    <section className="plaque p-5">
      <h2 className="gravure text-sm">{title}</h2>
      {note ? <p className="faible mt-1 max-w-prose text-sm">{note}</p> : null}
      <ul className="mt-4 space-y-4">
        {checks.map((check) => (
          <li key={check.check_id} className={`border-l-2 pl-4 ${accent}`}>
            <p className="text-sm font-medium">{check.description}</p>
            <p className="faible mt-0.5 font-mono text-xs">
              {check.check_id} · {check.category}
              {typeof check.affected_count === "number" ? ` · ${check.affected_count} élément(s)` : ""}
            </p>
            {check.affected_ids && check.affected_ids.length > 0 ? (
              <p className="faible mt-1 font-mono text-xs">{check.affected_ids.join(", ")}</p>
            ) : null}
            {check.not_executed_reason ? (
              <p className="faible mt-1 max-w-prose text-sm">{check.not_executed_reason}</p>
            ) : null}
            {check.correction_pointer ? (
              <p className="mt-2 text-sm">
                <span className="font-medium">→ {check.correction_pointer.agent}</span> :{" "}
                {check.correction_pointer.action}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function CorrectionList({ label, steps }: { label: string; steps: CorrectionStep[] }) {
  if (steps.length === 0) return null;

  return (
    <div className="mt-4">
      <h3 className="gravure faible text-[0.625rem]">{label}</h3>
      <ol className="mt-2 space-y-2">
        {steps.map((step) => (
          <li key={`${label}-${step.step}`} className="arete border px-4 py-3 text-sm">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="font-mono text-xs">étape {step.step}</span>
              <span className="font-medium">{step.responsible_agent}</span>
              {step.estimated_effort ? (
                <span className="faible text-xs">effort {step.estimated_effort}</span>
              ) : null}
            </div>
            <p className="mt-1">{step.action}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
