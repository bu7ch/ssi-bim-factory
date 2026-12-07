import "server-only";

import type { AgentDefinition, AgentSlug } from "@/lib/agents";
import { getAgent, isAgentSlug } from "@/lib/agents";
import { extractJsonBlocks, routeBlocks } from "@/lib/blocks";
import { extractPlan, injectAddresses, runAddressing } from "@/lib/addressing";
import { type BridgeOutcome, readRevitExport, runBridge } from "@/lib/bridge";
import { runConformityChecks } from "@/lib/conformity";
import {
  extractCompositionPlan,
  injectComposition,
  runComposition,
} from "@/lib/deliverables";
import { extractSpec, injectResults, runCalculation } from "@/lib/calculator";
import { EXTENSION_EXPORTS, type ImportRecord, type StoreImportOptions, storeImport } from "@/lib/imports";
import { buildAgentInput, demoResponse, isDemoMode } from "@/lib/dataSources";
import { callAgent } from "@/lib/model";
import {
  type AgentStatus,
  DEFAULT_ACTOR,
  emptyStatus,
  journalEntry,
  clearOutputs,
  readOutputs,
  readStatus,
  writeOutputs,
  writeStatus,
} from "@/lib/outputs";
import { clearValidatedMark, markLatestValidated, snapshotOutputs } from "@/lib/versions";
import { recordUsage } from "@/lib/usage";
import type { VigilancePoint } from "@/lib/vigilance";
import {
  VERDICT_LABELS,
  answerPoint,
  blocksValidation,
  readVigilance,
  rebuildVigilance,
} from "@/lib/vigilance";

/**
 * Exécution d'un agent et gestion de son cycle de validation.
 *
 * Toute écriture passe par ici pour garantir que le `_status.json` — l'audit
 * trail du projet — est mis à jour en même temps que les sorties.
 */

export interface RunOptions {
  clientId: string;
  projectId: string;
  slug: string;
  /** Sous-étape pour les Agents 6 et 10. */
  stepId?: string;
  /** Scénario topologique retenu par le projeteur (Agent 6, phase B). */
  scenarioId?: string;
  actor?: string;
}

export interface RunResult {
  ok: boolean;
  summary: string;
  files: string[];
  error?: string;
}

export async function runAgent(options: RunOptions): Promise<RunResult> {
  const agent = await getAgent(assertSlug(options.slug));
  return isDemoMode() ? runDemo(agent, options) : runLive(agent, options);
}

async function runDemo(agent: AgentDefinition, options: RunOptions): Promise<RunResult> {
  const response = demoResponse(options.projectId, agent.slug, options.stepId);
  if (!response) {
    return {
      ok: false,
      summary: "",
      files: [],
      error:
        `Aucune donnée de démonstration pour ${agent.prettyName} sur le projet ${options.projectId}. ` +
        `Renseignez ANTHROPIC_API_KEY dans platform/.env.local pour exécuter l'agent réellement.`,
    };
  }

  const files = { ...response.files };

  // Le scénario topologique retenu par le projeteur est estampillé dans la
  // sortie de la phase B — c'est lui qui engage la suite de la chaîne.
  if (options.scenarioId && files["networks.json"]) {
    const networks = files["networks.json"] as Record<string, unknown>;
    files["networks.json"] = { ...networks, selected_scenario: options.scenarioId };
  }

  const written = await writeOutputs(options.clientId, options.projectId, agent, files);
  await recordProduction(agent, options, written, "demo", response.summary);

  return { ok: true, summary: response.summary, files: written };
}

async function runLive(agent: AgentDefinition, options: RunOptions): Promise<RunResult> {
  const input = await buildAgentInput(options.clientId, options.projectId, agent, {
    previousStep: isLaterStep(agent, options.stepId),
  });

  let text: string;
  try {
    const call = await callAgent(
      agent,
      input,
      options.stepId ? [{ role: "user", content: `Sous-étape demandée : ${options.stepId}.` }] : [],
    );
    text = call.text;

    // Le compteur est alimenté même si la réponse s'avère inexploitable :
    // l'appel a été facturé, il doit apparaître au dossier.
    await recordUsage(options.clientId, options.projectId, {
      agent: agent.slug,
      model: call.model,
      input_tokens: call.input_tokens,
      output_tokens: call.output_tokens,
      cache_read_tokens: call.cache_read_tokens,
      cache_write_tokens: call.cache_write_tokens,
    });
  } catch (error) {
    return {
      ok: false,
      summary: "",
      files: [],
      error: `Appel au modèle en échec : ${error instanceof Error ? error.message : String(error)}`,
    };
  }

  const blocks = extractJsonBlocks(text);
  if (blocks.length === 0) {
    return {
      ok: false,
      summary: text.slice(0, 2000),
      files: [],
      error:
        "La réponse de l'agent ne contient aucun bloc JSON exploitable. " +
        "La réponse brute est conservée dans _agent_response.md.",
    };
  }

  const summary = text.split(/```/)[0]?.trim() ?? "";
  const written = await applyAgentBlocks(agent, options, blocks, "live", summary, {
    "_agent_response.md": text,
  });

  return { ok: true, summary, files: written };
}

/**
 * Sommes-nous sur une sous-étape autre que la première ? Elle doit alors
 * recevoir ce que l'agent a produit au tour précédent. La première, elle, part
 * des seules sorties amont — lui renvoyer un état antérieur l'inviterait à le
 * recopier plutôt qu'à le refaire.
 */
function isLaterStep(agent: AgentDefinition, stepId: string | undefined): boolean {
  if (!stepId) return false;
  const steps = agent.ui.steps ?? [];
  return steps.length > 0 && steps[0]?.id !== stepId;
}

/**
 * Écrit les blocs JSON d'une réponse d'agent dans les fichiers qu'il déclare,
 * dans l'ordre, puis journalise la production.
 *
 * Partagé entre le bouton « Lancer » et le chat : produire depuis la
 * conversation doit avoir exactement les mêmes effets, y compris la remise à
 * zéro de la validation.
 */
export async function applyAgentBlocks(
  agent: AgentDefinition,
  options: RunOptions,
  blocks: unknown[],
  source: "demo" | "live",
  summary: string,
  extra: Record<string, unknown> = {},
): Promise<string[]> {
  const files: Record<string, unknown> = {
    ...extra,
    ...routeBlocks(agent.ui.outputFiles, blocks),
  };

  const written = await writeOutputs(options.clientId, options.projectId, agent, files);
  await recordProduction(agent, options, written, source, summary);
  return written;
}

/**
 * Dit pourquoi le script de calcul ne peut pas démarrer. « Champs attendus
 * absents » n'aide personne : le projeteur doit savoir s'il manque une fiche
 * technique, si l'agent s'est déclaré bloqué, ou si la structure a dérivé.
 */
function diagnoseSpec(balance: unknown): string {
  const record = asRecord(balance);
  if (!record) {
    return "power_balance_smsi.json n'est pas un objet JSON exploitable.";
  }

  const status = record["status"];
  const reason = record["blocking_reason"];
  if (typeof reason === "string" && reason.trim()) {
    return `L'Agent 10 s'est déclaré bloqué en passe 1 : ${reason} Le script de calcul ne démarre pas sur un inventaire incomplet.`;
  }
  if (typeof status === "string" && /block/i.test(status)) {
    return "L'Agent 10 s'est déclaré bloqué en passe 1 : relancez-la une fois les données manquantes fournies.";
  }

  if (!Array.isArray(record["equipment_inventory"])) {
    return (
      "power_balance_smsi.json ne porte pas d'`equipment_inventory` à sa racine — " +
      `clés trouvées : ${Object.keys(record).slice(0, 8).join(", ") || "aucune"}. ` +
      "Relancez la passe 1."
    );
  }

  return "La sortie de la passe 1 ne porte pas les champs attendus par le script de calcul.";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Passe 2 de l'Agent 10 : le script de calcul aval exécute l'arithmétique sur
 * la spécification de la passe 1, puis les résultats sont réinjectés.
 * C'est ici que le principe « le LLM ne calcule pas » devient tangible.
 */
export async function runCalculationPass(options: RunOptions): Promise<RunResult> {
  const agent = await getAgent(assertSlug(options.slug));
  const outputs = await readOutputs(options.clientId, options.projectId, agent);

  const balance = outputs.find((file) => file.name === "power_balance_smsi.json")?.json;
  const aes = outputs.find((file) => file.name === "aes_dimensioning.json")?.json;

  if (!balance || !aes) {
    return {
      ok: false,
      summary: "",
      files: [],
      error: "Passe 1 introuvable : lancez d'abord la spécification du calcul.",
    };
  }

  const spec = extractSpec({ power_balance_smsi: balance, aes_dimensioning: aes });
  if (!spec) {
    return {
      ok: false,
      summary: "",
      files: [],
      error: diagnoseSpec(balance),
    };
  }

  const results = runCalculation(spec);
  const injected = injectResults({ power_balance_smsi: balance, aes_dimensioning: aes }, results) as Record<
    string,
    unknown
  >;

  const written = await writeOutputs(options.clientId, options.projectId, agent, {
    "power_balance_smsi.json": injected["power_balance_smsi"],
    "aes_dimensioning.json": injected["aes_dimensioning"],
    "calculation_results.json": injected["downstream_script_results"],
  });

  const summary = [
    `Passe 2 exécutée par le script de calcul aval (aucune arithmétique faite par le LLM).`,
    `Consommation en veille : ${results.power_balance.total_standby_ma_raw} mA brut, ` +
      `${results.power_balance.total_standby_ma_with_safety} mA avec coefficient de sécurité.`,
    `Capacité batterie requise : ${results.aes.battery_capacity_ah_required} Ah → ` +
      `${results.aes.aes_model_recommended ?? "aucun modèle du catalogue ne convient"}.`,
    results.errors.length > 0 ? `Erreurs : ${results.errors.join(" | ")}` : "Aucune erreur de calcul.",
  ].join("\n");

  await recordProduction(agent, options, written, "demo", summary);

  return { ok: results.errors.length === 0, summary, files: written };
}

/**
 * Passe 2 de l'Agent 7 : le script attribue les adresses depuis le plan validé
 * en passe 1. Aucun appel au modèle — voir l'en-tête de `addressing.ts`.
 */
export async function runAddressingPass(options: RunOptions): Promise<RunResult> {
  const agent = await getAgent(assertSlug(options.slug));
  const outputs = await readOutputs(options.clientId, options.projectId, agent);

  const passOne = outputs.find((file) => file.name === "addressing.json")?.json;
  if (!passOne) {
    return {
      ok: false,
      summary: "",
      files: [],
      error: "Passe 1 introuvable : lancez d'abord le plan d'adressage.",
    };
  }

  const plan = extractPlan(passOne);
  if (!plan) {
    return { ok: false, summary: "", files: [], error: diagnosePlan(passOne) };
  }

  const results = runAddressing(plan);
  const injected = injectAddresses(passOne, results) as Record<string, unknown>;

  const written = await writeOutputs(options.clientId, options.projectId, agent, {
    "addressing.json": stripScriptResults(injected),
    "addressing_results.json": injected["downstream_script_results"],
  });

  const summary = [
    "Passe 2 exécutée par le script d'attribution aval (aucune adresse attribuée par le LLM).",
    `${results.total_addressed} adresse(s) sur ${results.loops.length} boucle(s)` +
      (results.total_not_addressable > 0
        ? `, ${results.total_not_addressable} équipement(s) non adressable(s).`
        : "."),
    results.duplicate_addresses.length > 0
      ? `Doublons : ${results.duplicate_addresses.join(", ")}.`
      : "Aucun doublon d'adresse.",
    results.errors.length > 0
      ? `Erreurs : ${results.errors.join(" | ")}`
      : "Aucune erreur d'attribution.",
  ].join("\n");

  await recordProduction(agent, options, written, "demo", summary);

  return { ok: results.errors.length === 0, summary, files: written };
}

/**
 * La trace vit dans son propre fichier : la laisser aussi dans `addressing.json`
 * la ferait repartir dans le prompt des Agents 8 et 11, qui n'en font rien.
 */
function stripScriptResults(injected: Record<string, unknown>): Record<string, unknown> {
  const { downstream_script_results: _trace, ...rest } = injected;
  return rest;
}

function diagnosePlan(passOne: unknown): string {
  const record = asRecord(passOne);
  if (!record) return "addressing.json n'est pas un objet JSON exploitable.";

  if (!asRecord(record["constructor_rules_understood"])) {
    return (
      "addressing.json ne porte pas de `constructor_rules_understood` — " +
      `clés trouvées : ${Object.keys(record).slice(0, 8).join(", ") || "aucune"}. ` +
      "Le script n'attribue rien sans les règles constructeur traduites par l'agent."
    );
  }

  if (!Array.isArray(record["addressing"])) {
    return "addressing.json ne porte pas de tableau `addressing` : relancez la passe 1.";
  }

  return "La sortie de la passe 1 ne porte pas les champs attendus par le script d'attribution.";
}

/**
 * Passe 2 de l'Agent 8 : le script joint les sorties amont et compte. C'est le
 * seul script de la chaîne à lire au-delà de son propre agent — composer un
 * livrable, c'est précisément rapprocher plusieurs sorties.
 */
export async function runCompositionPass(options: RunOptions): Promise<RunResult> {
  const agent = await getAgent(assertSlug(options.slug));
  const outputs = await readOutputs(options.clientId, options.projectId, agent);
  const files = Object.fromEntries(outputs.map((file) => [file.name, file.json]));

  const plan = extractCompositionPlan(files);
  if (!plan) {
    return {
      ok: false,
      summary: "",
      files: [],
      error:
        "Passe 1 introuvable ou incomplète : le script attend au moins un tableau de " +
        "codification ou un quantitatif déclaré. Relancez le plan de composition.",
    };
  }

  const [zones, placements, addressing] = await Promise.all([
    upstreamFile(options, "agent3-zoning", "zones.json"),
    upstreamFile(options, "agent5-implantation", "placement_specifications.json"),
    upstreamFile(options, "agent7-adressage", "addressing.json"),
  ]);

  const missing = [
    zones === null ? "Agent 3 (zones.json)" : null,
    placements === null ? "Agent 5 (placement_specifications.json)" : null,
    addressing === null ? "Agent 7 (addressing.json)" : null,
  ].filter((entry): entry is string => entry !== null);

  if (missing.length > 0) {
    return {
      ok: false,
      summary: "",
      files: [],
      error: `Sorties amont manquantes : ${missing.join(", ")}. Le script ne compose rien sans elles.`,
    };
  }

  const results = runComposition(plan, { zones, placements, addressing });
  const injected = injectComposition(files, results);

  const written = await writeOutputs(options.clientId, options.projectId, agent, injected);

  const quantitatif = results.quantitatives[0];
  const summary = [
    "Passe 2 exécutée par le script de composition aval (aucun comptage fait par le LLM).",
    `Inventaire reconstitué : ${results.inventory_size} équipement(s)` +
      (quantitatif ? `, quantitatif global ${quantitatif.total_equipment}.` : "."),
    `${results.tables.length} tableau(x) de codification, ${results.schedules.length} nomenclature(s), ` +
      `${results.sheets.length} feuille(s) contrôlée(s).`,
    results.errors.length > 0
      ? `Erreurs : ${results.errors.join(" | ")}`
      : "Contrôle croisé avec l'Agent 5 : concordant.",
  ].join("\n");

  await recordProduction(agent, options, written, "demo", summary);

  return { ok: results.errors.length === 0, summary, files: written };
}

/**
 * Passe 1 de l'Agent 11 : le script établit les faits. L'ordre est inverse des
 * autres agents à script — les contrôles du §14 ne se déclarent pas, ils sont
 * fixés. L'agent lit ensuite ces faits et rédige le rapport.
 */
export async function runAuditPass(options: RunOptions): Promise<RunResult> {
  const agent = await getAgent(assertSlug(options.slug));

  const [zones, placements, familyMapping, networks, addressing, quantitatives, synoptics] =
    await Promise.all([
      upstreamFile(options, "agent3-zoning", "zones.json"),
      upstreamFile(options, "agent5-implantation", "placement_specifications.json"),
      upstreamFile(options, "agent5-implantation", "family_mapping.json"),
      upstreamFile(options, "agent6-cablage", "networks.json"),
      upstreamFile(options, "agent7-adressage", "addressing.json"),
      upstreamFile(options, "agent8-livrables", "quantitatives.json"),
      upstreamFile(options, "agent9-synoptiques", "synoptics.json"),
    ]);

  const manquants = [
    zones === null ? "Agent 3" : null,
    placements === null ? "Agent 5" : null,
    networks === null ? "Agent 6" : null,
    addressing === null ? "Agent 7" : null,
    quantitatives === null ? "Agent 8" : null,
    synoptics === null ? "Agent 9" : null,
  ].filter((entry): entry is string => entry !== null);

  if (manquants.length > 0) {
    return {
      ok: false,
      summary: "",
      files: [],
      error:
        `Sorties amont manquantes : ${manquants.join(", ")}. L'audit ne tourne pas sur une ` +
        `chaîne incomplète — ce serait un faux positif dangereux.`,
    };
  }

  const findings = runConformityChecks({
    zones,
    placements,
    familyMapping,
    networks,
    addressing,
    quantitatives,
    synoptics,
    upstreamWarnings: await countUpstreamWarnings(options, agent),
    // Produit par le pont pyRevit, et seulement par lui. Absent, les trois
    // contrôles qui en dépendent ressortent non exécutés.
    revitExport: await readRevitExport(options.clientId, options.projectId),
  });

  const written = await writeOutputs(options.clientId, options.projectId, agent, {
    "audit_findings.json": findings,
  });

  const summary = [
    "Passe 1 exécutée par le script d'audit amont (aucun contrôle constaté par le LLM).",
    `${findings.summary.passed} contrôle(s) conforme(s), ${findings.summary.failed_blocking} bloquant(s), ` +
      `${findings.summary.failed_non_blocking} non bloquant(s), ${findings.summary.not_executed} non exécuté(s).`,
    `Livraison : ${findings.summary.delivery_readiness}. ${findings.summary.delivery_readiness_reason}`,
  ].join("\n");

  await recordProduction(agent, options, written, "demo", summary);

  return { ok: true, summary, files: written };
}

/** Compte les points signalés par chaque agent amont, pour mémoire du signataire. */
async function countUpstreamWarnings(
  options: RunOptions,
  agent: AgentDefinition,
): Promise<{ agent: string; count: number }[]> {
  return Promise.all(
    agent.dependsOn.map(async (slug) => {
      const dependency = await getAgent(slug);
      const outputs = await readOutputs(options.clientId, options.projectId, dependency);
      const count = outputs.reduce((total, file) => {
        const warnings = asRecord(file.json)?.["warnings"];
        return total + (Array.isArray(warnings) ? warnings.length : 0);
      }, 0);
      return { agent: dependency.prettyName, count };
    }),
  );
}

/** Lit un fichier précis dans les sorties d'un agent amont. */
async function upstreamFile(
  options: RunOptions,
  slug: AgentSlug,
  name: string,
): Promise<unknown | null> {
  const agent = await getAgent(slug);
  const outputs = await readOutputs(options.clientId, options.projectId, agent);
  return outputs.find((file) => file.name === name)?.json ?? null;
}

/**
 * Exécute une spécification dans la maquette, et journalise le geste.
 *
 * L'appel au pont vit dans `bridge.ts` ; ce qu'il laisse au `_status.json`
 * vit ici, comme toute écriture du journal. Une exécution Revit **ne touche
 * pas** `ready_for_next_agent` : elle ne produit aucun livrable, elle applique
 * un livrable déjà validé. Journaliser sans rien invalider est exactement ce
 * qu'on veut — l'inverse ferait revalider le projeteur pour avoir cliqué.
 */
export async function executeInRevit(
  options: RunOptions & { operation: string; dryRun: boolean },
): Promise<BridgeOutcome> {
  const agent = await getAgent(assertSlug(options.slug));
  const actor = options.actor ?? DEFAULT_ACTOR;

  const outcome = await runBridge({
    clientId: options.clientId,
    projectId: options.projectId,
    slug: agent.slug,
    operation: options.operation,
    dryRun: options.dryRun,
  });

  // Un essai à blanc ne modifie rien : il n'a pas sa place au dossier de
  // traçabilité, où il diluerait les exécutions réelles.
  if (outcome.report === null || outcome.report.dry_run) return outcome;

  const status =
    (await readStatus(options.clientId, options.projectId, agent)) ?? emptyStatus(agent.slug);

  const detail = [
    `travail ${outcome.report.job_id} — ${options.operation}`,
    outcome.report.document ? `maquette « ${outcome.report.document.title} »` : null,
    outcome.ok ? outcome.message : `échec — ${outcome.message}`,
  ]
    .filter(Boolean)
    .join(" — ")
    .slice(0, 300);

  await writeStatus(options.clientId, options.projectId, agent, {
    ...status,
    journal: [...status.journal, journalEntry("executed", actor, detail)],
  });

  return outcome;
}

/**
 * Importe un relevé de l'extension Revit, et le journalise chez chaque agent
 * qui le reçoit.
 *
 * Comme une exécution Revit, un import **ne touche pas**
 * `ready_for_next_agent` : il ne produit aucun livrable. Il change en revanche
 * une entrée de l'agent — une validation antérieure devient caduque, et
 * `workflow.ts` le signale à partir de l'horodatage de l'import.
 */
export async function importFromExtension(
  options: StoreImportOptions,
): Promise<{ record: ImportRecord; created: boolean }> {
  const actor = options.actor ?? DEFAULT_ACTOR;
  const declared = EXTENSION_EXPORTS[options.exportId];
  if (!declared) throw new Error(`Export inconnu : ${options.exportId}.`);

  const outcome = await storeImport({ ...options, actor });
  if (!outcome.created) return outcome;

  const { record } = outcome;
  const detail = [
    `${declared.button} — maquette « ${record.model} » — import ${record.id}`,
    `sha256 ${record.sha256.slice(0, 12)}`,
    record.verified ? `pris sur le poste : ${record.source}` : "téléversé, origine non vérifiée",
    `extension ${record.extension_version ?? "version non relevée"}`,
  ]
    .join(" — ")
    .slice(0, 300);

  for (const slug of declared.agents) {
    const agent = await getAgent(slug);
    const status =
      (await readStatus(options.clientId, options.projectId, agent)) ?? emptyStatus(agent.slug);
    await writeStatus(options.clientId, options.projectId, agent, {
      ...status,
      journal: [...status.journal, journalEntry("imported", actor, detail)],
    });
  }

  return outcome;
}

/**
 * Point d'entrée unique d'une exécution. Certaines sous-étapes ne sont pas des
 * appels au modèle mais des scripts déterministes : c'est ici, et nulle part
 * ailleurs, qu'on sait lesquelles.
 */
const SCRIPTED_STEPS: Record<string, (options: RunOptions) => Promise<RunResult>> = {
  "agent7-adressage/passe-2": runAddressingPass,
  "agent11-controle-qualite/passe-1": runAuditPass,
  "agent8-livrables/passe-2": runCompositionPass,
  "agent10-calculs/passe-2": runCalculationPass,
};

export async function runStep(options: RunOptions): Promise<RunResult> {
  const scripted = SCRIPTED_STEPS[`${options.slug}/${options.stepId ?? ""}`];
  return scripted ? scripted(options) : runAgent(options);
}

/**
 * Cette sous-étape est-elle exécutée par un script ? Le chat en a besoin pour
 * ne pas aller chercher une réponse pré-écrite là où il n'y en a pas.
 */
export function isScriptedStep(slug: string, stepId: string | null | undefined): boolean {
  return `${slug}/${stepId ?? ""}` in SCRIPTED_STEPS;
}

export async function validateAgent(options: RunOptions): Promise<void> {
  const agent = await getAgent(assertSlug(options.slug));
  const actor = options.actor ?? DEFAULT_ACTOR;
  const status = (await readStatus(options.clientId, options.projectId, agent)) ?? emptyStatus(agent.slug);

  // Le bouton est grisé sans sortie, mais un bouton grisé n'est pas un
  // contrôle : le formulaire reste postable. Valider un dossier vide
  // débloquerait toute la chaîne aval sur du néant, et le journal porterait
  // une signature sans objet.
  const outputs = await readOutputs(options.clientId, options.projectId, agent);
  if (outputs.length === 0) {
    throw new Error(
      `${agent.prettyName} n'a produit aucune sortie : il n'y a rien à valider. Lancez-le d'abord.`,
    );
  }

  // Valider, c'est répondre aux points que l'agent a lui-même signalés. Tant
  // qu'un point est en attente — ou tranché « à corriger » — la sortie n'est
  // pas signable.
  const vigilance = await readVigilance(options.clientId, options.projectId, agent);
  const blocking = blocksValidation(vigilance);
  if (blocking.length > 0) {
    const pending = blocking.filter((point) => point.verdict === "pending").length;
    throw new Error(
      pending > 0
        ? `${pending} point${pending > 1 ? "s" : ""} de vigilance sans réponse. Tranchez-les avant de valider.`
        : `${blocking.length} point${blocking.length > 1 ? "s" : ""} marqué${blocking.length > 1 ? "s" : ""} « à corriger » : relancez l'agent plutôt que de valider.`,
    );
  }

  // La validation porte sur une version précise, pas sur « l'agent ». C'est ce
  // qui permet de dire plus tard « vous avez validé la v2, la v3 a été
  // produite depuis ».
  await markLatestValidated(options.clientId, options.projectId, agent, actor);

  const answered = vigilance.points.length;
  const arbitrated = vigilance.points.filter((point) => point.verdict === "arbitrated").length;

  await writeStatus(options.clientId, options.projectId, agent, {
    ...status,
    ready_for_next_agent: true,
    validated_at: new Date().toISOString(),
    validated_by: actor,
    journal: [
      ...status.journal,
      journalEntry(
        "validated",
        actor,
        answered === 0
          ? "Sortie validée par le projeteur — aucun point de vigilance signalé"
          : `Sortie validée par le projeteur — ${answered} point(s) de vigilance tranché(s)` +
            `${arbitrated > 0 ? `, dont ${arbitrated} arbitré(s)` : ""}`,
      ),
    ],
  });
}

/**
 * Tranche un point de vigilance et l'inscrit au journal, avec son énoncé.
 * Passe par le runner comme toute écriture : le `_status.json` doit porter la
 * trace de ce qui a été accepté, pas seulement le fichier des points.
 */
export async function answerVigilance(
  options: RunOptions & {
    pointId: string;
    verdict: "accepted" | "arbitrated" | "to_correct";
    comment: string;
  },
): Promise<VigilancePoint> {
  const agent = await getAgent(assertSlug(options.slug));
  const actor = options.actor ?? DEFAULT_ACTOR;

  const point = await answerPoint(options.clientId, options.projectId, agent, {
    pointId: options.pointId,
    verdict: options.verdict,
    comment: options.comment,
    by: actor,
  });

  const status = (await readStatus(options.clientId, options.projectId, agent)) ?? emptyStatus(agent.slug);
  await writeStatus(options.clientId, options.projectId, agent, {
    ...status,
    journal: [
      ...status.journal,
      journalEntry(
        "vigilance",
        actor,
        `${VERDICT_LABELS[options.verdict]} — « ${point.statement.slice(0, 160)} »` +
          (point.comment ? ` · ${point.comment}` : ""),
      ),
    ],
  });

  return point;
}

export async function invalidateAgent(options: RunOptions): Promise<void> {
  const agent = await getAgent(assertSlug(options.slug));
  const actor = options.actor ?? DEFAULT_ACTOR;
  const status = (await readStatus(options.clientId, options.projectId, agent)) ?? emptyStatus(agent.slug);

  await clearValidatedMark(options.clientId, options.projectId, agent);

  await writeStatus(options.clientId, options.projectId, agent, {
    ...status,
    ready_for_next_agent: false,
    validated_at: null,
    validated_by: null,
    journal: [
      ...status.journal,
      journalEntry("invalidated", actor, "Validation retirée — les agents aval sont rebloqués"),
    ],
  });
}

/**
 * Contournement de la chaîne. Le README est explicite : c'est permis pour du
 * debug ou une reprise en cas d'exception, mais toujours journalisé.
 */
export async function overrideAgent(options: RunOptions & { reason: string }): Promise<void> {
  const agent = await getAgent(assertSlug(options.slug));
  const actor = options.actor ?? DEFAULT_ACTOR;
  const status = (await readStatus(options.clientId, options.projectId, agent)) ?? emptyStatus(agent.slug);
  const at = new Date().toISOString();

  await writeStatus(options.clientId, options.projectId, agent, {
    ...status,
    override: { active: true, reason: options.reason, at, by: actor },
    journal: [
      ...status.journal,
      journalEntry("override", actor, `Chaîne court-circuitée — motif : ${options.reason}`),
    ],
  });
}

/**
 * Déclare un agent sans objet sur ce projet. Il cesse de bloquer ses agents
 * aval sans avoir à produire quoi que ce soit.
 *
 * Ce n'est pas un contournement : le contournement dit « je passe outre une
 * dépendance non validée », celui-ci dit « cette étape n'existe pas sur ce
 * projet ». Les deux sont journalisés, mais seul le second réduit le
 * périmètre du livrable — c'est pourquoi il apparaît en propre au dossier.
 */
export async function skipAgent(options: RunOptions & { reason: string }): Promise<void> {
  const agent = await getAgent(assertSlug(options.slug));
  const actor = options.actor ?? DEFAULT_ACTOR;
  const status = (await readStatus(options.clientId, options.projectId, agent)) ?? emptyStatus(agent.slug);

  const outputs = await readOutputs(options.clientId, options.projectId, agent);
  if (outputs.length > 0) {
    throw new Error(
      `${agent.prettyName} a déjà produit des sorties. Réinitialisez-le avant de le déclarer sans objet.`,
    );
  }

  await writeStatus(options.clientId, options.projectId, agent, {
    ...status,
    not_applicable: { active: true, reason: options.reason, at: new Date().toISOString(), by: actor },
    journal: [
      ...status.journal,
      journalEntry("skipped", actor, `Déclaré sans objet — motif : ${options.reason}`),
    ],
  });
}

export async function unskipAgent(options: RunOptions): Promise<void> {
  const agent = await getAgent(assertSlug(options.slug));
  const actor = options.actor ?? DEFAULT_ACTOR;
  const status = (await readStatus(options.clientId, options.projectId, agent)) ?? emptyStatus(agent.slug);

  await writeStatus(options.clientId, options.projectId, agent, {
    ...status,
    not_applicable: null,
    journal: [
      ...status.journal,
      journalEntry("unskipped", actor, "Remis au périmètre du projet"),
    ],
  });
}

export async function resetAgent(options: RunOptions): Promise<void> {
  const agent = await getAgent(assertSlug(options.slug));
  const actor = options.actor ?? DEFAULT_ACTOR;
  const status = await readStatus(options.clientId, options.projectId, agent);

  await clearOutputs(options.clientId, options.projectId, agent);
  await writeStatus(options.clientId, options.projectId, agent, {
    ...emptyStatus(agent.slug),
    journal: [
      ...(status?.journal ?? []),
      journalEntry("reset", actor, "Sorties supprimées, agent remis à zéro"),
    ],
  });
}

async function recordProduction(
  agent: AgentDefinition,
  options: RunOptions,
  files: string[],
  source: "demo" | "live",
  summary: string,
): Promise<void> {
  const actor = options.actor ?? DEFAULT_ACTOR;
  const previous = await readStatus(options.clientId, options.projectId, agent);
  const status: AgentStatus = previous ?? emptyStatus(agent.slug);

  const detail = [
    options.stepId ? `sous-étape ${options.stepId}` : null,
    options.scenarioId ? `scénario ${options.scenarioId}` : null,
    `mode ${source === "demo" ? "démonstration" : "réel"}`,
    summary.split("\n")[0]?.slice(0, 200),
  ]
    .filter(Boolean)
    .join(" — ");

  // L'archivage suit l'écriture : la version N est l'état laissé par la Nième
  // exécution, ce qui rend la comparaison N-1 → N directement lisible.
  const snapshot = await snapshotOutputs(options.clientId, options.projectId, agent, {
    source,
    by: actor,
    step: options.stepId,
    detail,
  });

  // Les points de vigilance sont refaits à chaque production, sans report des
  // réponses précédentes : une nouvelle sortie est une nouvelle lecture.
  const produced = await readOutputs(options.clientId, options.projectId, agent);
  const vigilance = await rebuildVigilance(
    options.clientId,
    options.projectId,
    agent,
    produced,
    snapshot?.version ?? 0,
  );

  await writeStatus(options.clientId, options.projectId, agent, {
    ...status,
    // Une nouvelle production invalide la validation précédente : le projeteur
    // doit revalider ce qu'il n'a pas encore relu.
    ready_for_next_agent: false,
    validated_at: null,
    validated_by: null,
    produced_at: new Date().toISOString(),
    produced_by: source,
    files: [...new Set([...status.files, ...files])],
    journal: [
      ...status.journal,
      journalEntry(
        "produced",
        actor,
        [
          snapshot ? `version ${snapshot.version}` : null,
          detail,
          vigilance.points.length > 0
            ? `${vigilance.points.length} point(s) de vigilance à trancher`
            : null,
        ]
          .filter(Boolean)
          .join(" — "),
      ),
    ],
  });
}

export function assertSlug(slug: string): AgentSlug {
  if (!isAgentSlug(slug)) throw new Error(`Agent inconnu : ${slug}`);
  return slug;
}
