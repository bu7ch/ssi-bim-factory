import type { AgentSlug } from "@/lib/agents";
import type { OutputFile } from "@/lib/outputs";

/**
 * Métriques métier affichées à côté de chaque agent dans le tableau de bord
 * (« Agent 3 — Zoning (24 ZD, 5 ZMS) »).
 *
 * Lecture volontairement défensive : les sorties viennent d'un LLM ou d'un
 * fichier édité à la main, leur forme n'est jamais garantie. Une clé absente
 * fait disparaître la métrique, jamais planter la page.
 */
export function summarize(slug: AgentSlug, files: OutputFile[]): string | null {
  const json = (name: string): unknown => files.find((file) => file.name === name)?.json ?? null;
  const parts: string[] = [];

  switch (slug) {
    case "agent1-preparation-maquette": {
      push(parts, count(json("views.json"), "views"), "vue", "vues");
      push(parts, count(json("sheets.json"), "sheets"), "feuille", "feuilles");
      push(parts, count(json("schedules.json"), "schedules"), "nomenclature", "nomenclatures");
      break;
    }

    case "agent2-creation-espaces": {
      push(parts, count(json("spaces.json"), "spaces"), "espace", "espaces");
      const excluded = count(json("spaces.json"), "excluded_rooms");
      if (excluded) parts.push(`${excluded} exclu${excluded > 1 ? "s" : ""}`);
      break;
    }

    case "agent3-zoning": {
      const zones = list(json("zones.json"), "zones");
      for (const type of ["ZD", "ZMS", "ZE", "ZDA"]) {
        const total = zones.filter((zone) => field(zone, "type") === type).length;
        if (total > 0) parts.push(`${total} ${type}`);
      }
      break;
    }

    case "agent4-analyse-risques": {
      const fiches = count(json("risk_analysis.json"), "risk_analysis");
      push(parts, fiches, "fiche", "fiches");
      const toReview = list(json("risk_analysis.json"), "risk_analysis").filter(
        (fiche) => field(nested(fiche, "risk_characterization"), "confidence") !== "high",
      ).length;
      if (toReview > 0) parts.push(`${toReview} à revoir`);
      break;
    }

    case "agent5-implantation": {
      const specs = list(json("placement_specifications.json"), "placement_specifications");
      const equipment = specs.reduce<number>(
        (total, spec) =>
          total + list(spec, "equipment").reduce<number>((sum, item) => sum + quantity(item), 0),
        0,
      );
      push(parts, specs.length, "local traité", "locaux traités");
      push(parts, equipment, "équipement", "équipements");
      break;
    }

    case "agent6-cablage": {
      const scenarios = count(json("topology_scenarios.json"), "topology_scenarios");
      const networks = list(json("networks.json"), "networks");
      const loops = networks.reduce<number>(
        (total, network) => total + list(network, "loops").length,
        0,
      );
      if (loops > 0) push(parts, loops, "boucle", "boucles");
      else if (scenarios) parts.push(`${scenarios} scénarios proposés`);
      const length = numberAt(json("networks.json"), ["cable_inventory", "total_length_m"]);
      if (length !== null) parts.push(`${length} m de câble`);
      break;
    }

    case "agent7-adressage": {
      const total = numberAt(json("addressing.json"), ["qa_report", "total_equipment_addressed"]);
      if (total !== null) push(parts, total, "adresse", "adresses");
      push(parts, count(json("addressing.json"), "addressing"), "boucle", "boucles");
      break;
    }

    case "agent8-livrables": {
      push(parts, count(json("sheets_populated.json"), "sheets_populated"), "feuille peuplée", "feuilles peuplées");
      const total = numberAt(json("quantitatives.json"), ["quantitatives", "0", "total_equipment"]);
      if (total !== null) parts.push(`${total} équipements`);
      break;
    }

    case "agent9-synoptiques": {
      push(parts, count(json("synoptics.json"), "synoptics"), "synoptique", "synoptiques");
      break;
    }

    case "agent10-calculs": {
      if (files.length === 0) break;
      const pending = files.some((file) => file.raw.includes("computed_by_downstream_script"));
      parts.push(pending ? "passe 1 — calcul en attente" : "passe 2 — résultats injectés");
      break;
    }

    case "agent11-controle-qualite": {
      const report = json("audit_report.json");
      const readiness = stringAt(report, ["summary", "delivery_readiness"]);
      if (readiness) parts.push(readiness);
      const blocking = numberAt(report, ["summary", "checks_failed_blocking"]);
      if (blocking !== null && blocking > 0) parts.push(`${blocking} écart${blocking > 1 ? "s" : ""} bloquant${blocking > 1 ? "s" : ""}`);
      break;
    }
  }

  return parts.length > 0 ? parts.join(", ") : null;
}

function push(parts: string[], total: number, singular: string, plural: string): void {
  if (total > 0) parts.push(`${total} ${total > 1 ? plural : singular}`);
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function list(value: unknown, key: string): unknown[] {
  const entry = record(value)?.[key];
  return Array.isArray(entry) ? entry : [];
}

function count(value: unknown, key: string): number {
  return list(value, key).length;
}

function nested(value: unknown, key: string): unknown {
  return record(value)?.[key] ?? null;
}

function field(value: unknown, key: string): unknown {
  return record(value)?.[key] ?? null;
}

/** Quantité d'un équipement : entière, ou « computed_from_… » qui compte pour 1. */
function quantity(item: unknown): number {
  const value = record(item)?.["quantity"];
  return typeof value === "number" ? value : 1;
}

function at(value: unknown, keys: string[]): unknown {
  let current: unknown = value;
  for (const key of keys) {
    if (Array.isArray(current)) current = current[Number(key)];
    else current = record(current)?.[key];
    if (current === undefined || current === null) return null;
  }
  return current;
}

function numberAt(value: unknown, keys: string[]): number | null {
  const found = at(value, keys);
  return typeof found === "number" ? found : null;
}

function stringAt(value: unknown, keys: string[]): string | null {
  const found = at(value, keys);
  return typeof found === "string" ? found : null;
}
