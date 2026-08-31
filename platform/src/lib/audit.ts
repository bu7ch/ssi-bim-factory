import "server-only";

import { getAgent } from "@/lib/agents";
import { type OutputFile, readOutputs } from "@/lib/outputs";

/**
 * Lecture du rapport de l'Agent 11.
 *
 * L'Agent 11 ne modifie rien : il constate. Sa sortie est une décision de
 * conformité (`READY` / `NOT_READY`) accompagnée d'un plan de correction qui
 * pointe vers l'agent à relancer. Chaque exécution horodatée est archivée
 * dans `audit_reports/` et devient un artefact du projet.
 */

export const AUDIT_SLUG = "agent11-controle-qualite";

export interface CorrectionPointer {
  agent: string;
  action: string;
}

export interface AuditCheck {
  check_id: string;
  category: string;
  description: string;
  status: "passed" | "failed" | string;
  severity?: "blocking" | "non_blocking" | string;
  affected_count?: number;
  affected_ids?: string[];
  correction_pointer?: CorrectionPointer;
  /** Renseigné quand le contrôle n'a pas pu être exécuté. */
  not_executed_reason?: string;
  detailed_comparison?: { by_type_and_building?: TriangularRow[] };
}

export interface TriangularRow {
  equipment_type: string;
  building?: string;
  quantity_plans_agent8: number;
  quantity_risk_analysis_agent4: number;
  quantity_synoptics_agent9: number;
  match: boolean;
  delta?: Record<string, string[]>;
  correction_pointer?: CorrectionPointer;
}

export interface CorrectionStep {
  step: number;
  action: string;
  responsible_agent: string;
  estimated_effort?: string;
}

export interface AuditReport {
  audit_metadata?: { project?: string; audit_date?: string; audit_scope?: string };
  checks: AuditCheck[];
  summary?: {
    total_checks_executed?: number;
    checks_passed?: number;
    checks_failed_blocking?: number;
    checks_failed_non_blocking?: number;
    delivery_readiness?: string;
    delivery_readiness_reason?: string;
  };
  correction_plan?: {
    priority_1_blocking?: CorrectionStep[];
    priority_2_non_blocking?: CorrectionStep[];
  };
  warnings?: string[];
}

export interface AuditSnapshot {
  report: AuditReport | null;
  /** Rapports archivés, du plus récent au plus ancien. */
  history: { name: string; date: string | null }[];
}

export async function readAudit(clientId: string, projectId: string): Promise<AuditSnapshot> {
  const agent = await getAgent(AUDIT_SLUG);
  const files = await readOutputs(clientId, projectId, agent);

  return {
    report: parseReport(files.find((file) => file.name === "audit_report.json")),
    history: files
      .filter((file) => file.name.startsWith("audit_reports/"))
      .map((file) => ({
        name: file.name.replace("audit_reports/", ""),
        date: dateFromName(file.name),
      }))
      .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")),
  };
}

function parseReport(file: OutputFile | undefined): AuditReport | null {
  if (!file?.json || typeof file.json !== "object") return null;
  const raw = file.json as Record<string, unknown>;

  return {
    audit_metadata: asRecord(raw["audit_metadata"]) ?? undefined,
    checks: Array.isArray(raw["checks"]) ? (raw["checks"] as AuditCheck[]) : [],
    summary: (asRecord(raw["summary"]) as AuditReport["summary"]) ?? undefined,
    correction_plan: (asRecord(raw["correction_plan"]) as AuditReport["correction_plan"]) ?? undefined,
    warnings: Array.isArray(raw["warnings"]) ? (raw["warnings"] as string[]) : [],
  };
}

/**
 * Les rapports archivés sont nommés `audit-AAAA-MM-JJ_HHhMM.json` — deux-points
 * et fuseau sont proscrits dans un nom de fichier multiplateforme.
 */
function dateFromName(name: string): string | null {
  const match = /audit-(\d{4}-\d{2}-\d{2})_(\d{2})h(\d{2})\.json$/.exec(name);
  if (!match) return null;
  return `${match[1]}T${match[2]}:${match[3]}:00`;
}

export function triangularRows(report: AuditReport | null): TriangularRow[] {
  const check = report?.checks.find((entry) => entry.category === "central_control_triangular");
  return check?.detailed_comparison?.by_type_and_building ?? [];
}

function asRecord(value: unknown): Record<string, never> | null {
  return value && typeof value === "object" ? (value as Record<string, never>) : null;
}
