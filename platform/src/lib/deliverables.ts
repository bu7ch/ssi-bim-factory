/**
 * Script de composition aval de l'Agent 8 — simulateur.
 *
 * ─────────────────────────────────────────────────────────────────────────
 *  POURQUOI CE FICHIER EXISTE
 *
 *  L'Agent 8 ne compte pas et ne recopie pas. Le §14 du cahier des charges
 *  fait de la cohérence quantitative — nomenclatures = tableau de codification
 *  = quantitatif global = Agent 5 — le contrôle central du livrable. Or ce
 *  contrôle était jusqu'ici *déclaré* par le modèle lui-même, qui écrivait
 *  `cross_check_quantities_with_agent5: "match"` après avoir recopié à la main
 *  quelques centaines de lignes. Un agent qui s'auto-certifie sur le contrôle
 *  qu'il est censé subir ne contrôle rien.
 *
 *  Le partage est celui des Agents 7 et 10 :
 *
 *    - L'agent décide **ce qui figure** dans chaque livrable : cartouches,
 *      légendes, champs, tris, groupements, et la portée de chaque tableau.
 *      Ce sont des choix de bureau d'études, ils lui restent.
 *    - Le script **joint et compte** : il reconstitue l'inventaire unitaire
 *      depuis les sorties amont, remplit les lignes, ventile les quantités et
 *      confronte les totaux.
 *
 *  Ce que ce module ne fait jamais : inventer une identité d'équipement. Un
 *  équipement que la chaîne n'identifie pas unitairement — les buses
 *  d'extinction, qu'aucun agent ne numérote — reste un lot quantifié, avec
 *  `equipment_ref: null`. Le déclarer autrement produirait un tableau de
 *  codification d'apparence complète, dont une partie des repères n'existerait
 *  nulle part dans la maquette.
 * ─────────────────────────────────────────────────────────────────────────
 */

export const PENDING = "computed_by_downstream_script";

/**
 * Sélecteur déclaré par l'agent et évalué par le script. Tous les critères
 * sont facultatifs et se combinent par ET ; un sélecteur vide prend tout.
 */
export interface Scope {
  building?: string;
  level?: string;
  phase?: string;
  equipment_types?: string[];
  addressable_only?: boolean;
}

/**
 * Une ligne d'inventaire. `equipment_ref` porte le repère unitaire quand la
 * chaîne en fournit un ; sinon la ligne est un lot de `quantity` équipements
 * du même type dans le même local.
 */
export interface InventoryItem {
  equipment_ref: string | null;
  equipment_type: string;
  space_id: string;
  building: string | null;
  level: string | null;
  phase: string | null;
  zone_detection: string | null;
  loop_id: string | null;
  address: string | null;
  quantity: number;
}

export interface PlannedTable {
  table_id: string;
  scope: Scope;
}

export interface PlannedSheet {
  sheet_id: string;
  scope: Scope;
}

export interface PlannedSchedule {
  schedule_id: string;
  scope: Scope;
}

export interface CompositionPlan {
  sheets: PlannedSheet[];
  schedules: PlannedSchedule[];
  tables: PlannedTable[];
  quantitative_scopes: { scope_id: string; scope: Scope }[];
}

export interface CompositionSources {
  /** `zones.json` de l'Agent 3 — index local → bâtiment / niveau. */
  zones: unknown;
  /** `placement_specifications.json` de l'Agent 5 — quantités par local. */
  placements: unknown;
  /** `addressing.json` de l'Agent 7 — équipements identifiés et adressés. */
  addressing: unknown;
}

export interface QuantitativeResult {
  scope_id: string;
  by_type: Record<string, number>;
  by_building: Record<string, number>;
  by_phase: Record<string, number>;
  total_equipment: number;
}

export interface CompositionResults {
  inventory_size: number;
  quantitatives: QuantitativeResult[];
  tables: { table_id: string; rows: InventoryItem[]; total_rows: number; unidentified_rows: number }[];
  schedules: { schedule_id: string; row_count: number }[];
  sheets: { sheet_id: string; equipment_visible_count: number }[];
  trace: string[];
  validation: { check: string; passed: boolean; detail: string }[];
  errors: string[];
}

/**
 * Reconstitue l'inventaire unitaire du projet.
 *
 * L'Agent 5 raisonne par local et par quantité ; l'Agent 7 par équipement
 * individuel. Rapprocher les deux est exactement le contrôle du §14 : si
 * l'Agent 7 a adressé plus d'équipements d'un type dans un local que l'Agent 5
 * n'en a spécifié, c'est un écart amont, et c'est ici qu'il se voit.
 */
export function buildInventory(sources: CompositionSources): {
  inventory: InventoryItem[];
  trace: string[];
  errors: string[];
} {
  const trace: string[] = [];
  const errors: string[] = [];

  const location = spaceLocations(sources.zones);
  if (location.size === 0) {
    errors.push(
      "Aucune zone exploitable dans la sortie de l'Agent 3 : les ventilations par bâtiment " +
        "et par niveau ne peuvent pas être calculées.",
    );
  }

  const addressed = addressedUnits(sources.addressing);
  const lots = placementLots(sources.placements);

  if (lots.length === 0) {
    errors.push("Aucune quantité exploitable dans la sortie de l'Agent 5 : rien à composer.");
  }

  trace.push(
    `Inventaire : ${lots.length} lot(s) déclaré(s) par l'Agent 5, ` +
      `${addressed.length} équipement(s) identifié(s) par l'Agent 7.`,
  );

  const restants = new Map<string, typeof addressed>();
  for (const unit of addressed) {
    const key = `${unit.space_id}|${unit.equipment_type}`;
    restants.set(key, [...(restants.get(key) ?? []), unit]);
  }

  const inventory: InventoryItem[] = [];

  for (const lot of lots) {
    const key = `${lot.space_id}|${lot.equipment_type}`;
    const units = restants.get(key) ?? [];
    const identified = units.splice(0, lot.quantity);
    restants.set(key, units);

    const place = location.get(lot.space_id) ?? { building: null, level: null };

    for (const unit of identified) {
      inventory.push({
        equipment_ref: unit.equipment_ref,
        equipment_type: lot.equipment_type,
        space_id: lot.space_id,
        building: place.building,
        level: place.level,
        phase: lot.phase,
        zone_detection: unit.zone_detection ?? lot.zone_detection,
        loop_id: unit.loop_id,
        address: unit.address,
        quantity: 1,
      });
    }

    const reste = lot.quantity - identified.length;
    if (reste > 0) {
      inventory.push({
        equipment_ref: null,
        equipment_type: lot.equipment_type,
        space_id: lot.space_id,
        building: place.building,
        level: place.level,
        phase: lot.phase,
        zone_detection: lot.zone_detection,
        loop_id: null,
        address: null,
        quantity: reste,
      });
    }
  }

  // Ce qui reste côté Agent 7 n'a pas de contrepartie côté Agent 5 : l'écart
  // est réel, il est signalé plutôt qu'absorbé.
  for (const [key, units] of restants) {
    if (units.length === 0) continue;
    const [space, type] = key.split("|");
    errors.push(
      `${units.length} équipement(s) de type ${type} adressé(s) dans ${space} par l'Agent 7 ` +
        `sans quantité correspondante côté Agent 5. Écart amont à reprendre.`,
    );
  }

  const identifies = inventory.filter((item) => item.equipment_ref !== null).length;
  const lotsRestants = inventory.filter((item) => item.equipment_ref === null);
  trace.push(
    `Inventaire reconstitué : ${identifies} équipement(s) identifié(s) unitairement, ` +
      `${lotsRestants.reduce((total, item) => total + item.quantity, 0)} en lot non identifié ` +
      `(${[...new Set(lotsRestants.map((item) => item.equipment_type))].join(", ") || "aucun type"}).`,
  );

  return { inventory, trace, errors };
}

export function runComposition(
  plan: CompositionPlan,
  sources: CompositionSources,
): CompositionResults {
  const { inventory, trace, errors } = buildInventory(sources);

  const quantitatives = plan.quantitative_scopes.map((entry): QuantitativeResult => {
    const items = inventory.filter((item) => matches(item, entry.scope));
    const result = {
      scope_id: entry.scope_id,
      by_type: tally(items, (item) => item.equipment_type),
      by_building: tally(items, (item) => item.building ?? "non localisé"),
      by_phase: tally(items, (item) => item.phase ?? "non phasé"),
      total_equipment: total(items),
    };
    trace.push(`Quantitatif ${entry.scope_id} : ${result.total_equipment} équipement(s).`);
    return result;
  });

  const tables = plan.tables.map((table) => {
    const rows = inventory.filter((item) => matches(item, table.scope));
    const unidentified = rows.filter((row) => row.equipment_ref === null);
    trace.push(
      `Tableau ${table.table_id} : ${total(rows)} équipement(s) sur ${rows.length} ligne(s)` +
        (unidentified.length > 0
          ? `, dont ${total(unidentified)} sans repère unitaire en amont.`
          : "."),
    );
    return {
      table_id: table.table_id,
      rows,
      total_rows: total(rows),
      unidentified_rows: total(unidentified),
    };
  });

  const schedules = plan.schedules.map((schedule) => ({
    schedule_id: schedule.schedule_id,
    row_count: total(inventory.filter((item) => matches(item, schedule.scope))),
  }));

  const sheets = plan.sheets.map((sheet) => ({
    sheet_id: sheet.sheet_id,
    equipment_visible_count: total(inventory.filter((item) => matches(item, sheet.scope))),
  }));

  const inventoryTotal = total(inventory);
  const addressedTotal = inventory.filter((item) => item.address !== null).length;

  return {
    inventory_size: inventoryTotal,
    quantitatives,
    tables,
    schedules,
    sheets,
    trace,
    validation: [
      {
        check: "quantitative_totals_match_inventory",
        passed: quantitatives.every((entry) =>
          entry.total_equipment === sum(Object.values(entry.by_type)) &&
          entry.total_equipment === sum(Object.values(entry.by_building)) &&
          entry.total_equipment === sum(Object.values(entry.by_phase)),
        ),
        detail: "Les trois ventilations d'un quantitatif somment à son total",
      },
      {
        check: "codification_covers_inventory",
        passed:
          tables.length === 0 ||
          tables.some((table) => table.total_rows === inventoryTotal),
        detail:
          `Inventaire : ${inventoryTotal} équipement(s) ; tableaux : ` +
          `${tables.map((table) => `${table.table_id}=${table.total_rows}`).join(", ") || "aucun"}`,
      },
      {
        check: "addressed_equipment_reconciled",
        passed: !errors.some((error) => error.includes("sans quantité correspondante")),
        detail: `${addressedTotal} équipement(s) adressé(s) rattaché(s) à une quantité de l'Agent 5`,
      },
      {
        check: "all_equipment_located",
        passed: inventory.every((item) => item.building !== null && item.level !== null),
        detail: "Chaque équipement porte son bâtiment et son niveau, depuis le zonage de l'Agent 3",
      },
    ],
    errors,
  };
}

/**
 * Réinjecte les résultats dans les fichiers de la passe 1, en remplaçant les
 * marqueurs. La structure décidée par l'agent est conservée : le script ne
 * choisit ni les champs, ni les tris, ni les cartouches.
 */
export function injectComposition(
  files: Record<string, unknown>,
  results: CompositionResults,
): Record<string, unknown> {
  const output = structuredClone(files);

  forEachEntry(output["sheets_populated.json"], "sheets_populated", (sheet) => {
    const computed = results.sheets.find((entry) => entry.sheet_id === sheet["sheet_id"]);
    const check = asRecord(sheet["content_check"]);
    if (!computed || !check) return;
    check["equipment_visible_count"] = computed.equipment_visible_count;
    check["match"] = check["expected_from_agent5"] === computed.equipment_visible_count;
  });

  forEachEntry(output["schedules_populated.json"], "schedules_populated", (schedule) => {
    const computed = results.schedules.find(
      (entry) => entry.schedule_id === schedule["schedule_id"],
    );
    if (computed) schedule["row_count"] = computed.row_count;
  });

  forEachEntry(output["codification_tables.json"], "codification_tables", (table) => {
    const computed = results.tables.find((entry) => entry.table_id === table["table_id"]);
    if (!computed) return;
    table["rows"] = computed.rows;
    table["total_rows"] = computed.total_rows;
    table["unidentified_rows"] = computed.unidentified_rows;
  });

  const quantitatives = asRecord(output["quantitatives.json"]);
  if (quantitatives) {
    const declared = Array.isArray(quantitatives["quantitatives"])
      ? quantitatives["quantitatives"]
      : [];

    quantitatives["quantitatives"] = declared.map((entry) => {
      const record = asRecord(entry) ?? {};
      const computed = results.quantitatives.find(
        (candidate) => candidate.scope_id === record["scope"],
      );
      return computed ? { ...record, ...withoutScopeId(computed) } : record;
    });

    const report = asRecord(quantitatives["qa_report"]) ?? {};
    const reconciled = results.validation.find(
      (check) => check.check === "addressed_equipment_reconciled",
    );
    quantitatives["qa_report"] = {
      ...report,
      total_sheets_populated: results.sheets.length,
      total_schedules_populated: results.schedules.length,
      total_codification_tables: results.tables.length,
      cross_check_quantities_with_agent5: reconciled?.passed ? "match" : "mismatch",
      computed_by: "script de composition aval (platform/src/lib/deliverables.ts)",
      computed_at: new Date().toISOString(),
      ready_for_next_agent: results.errors.length === 0,
    };

    quantitatives["downstream_script_results"] = {
      trace: results.trace,
      validation: results.validation,
      errors: results.errors,
    };
  }

  return output;
}

/** Extrait le plan de composition des fichiers de la passe 1. */
export function extractCompositionPlan(files: Record<string, unknown>): CompositionPlan | null {
  const sheets = listOf(files["sheets_populated.json"], "sheets_populated");
  const schedules = listOf(files["schedules_populated.json"], "schedules_populated");
  const tables = listOf(files["codification_tables.json"], "codification_tables");
  const quantitatives = listOf(files["quantitatives.json"], "quantitatives");

  if (tables.length === 0 && quantitatives.length === 0) return null;

  return {
    sheets: sheets.flatMap((entry) => {
      const scope = scopeOf(entry["scope"]);
      return typeof entry["sheet_id"] === "string" && scope
        ? [{ sheet_id: entry["sheet_id"], scope }]
        : [];
    }),
    schedules: schedules.flatMap((entry) => {
      const scope = scopeOf(entry["scope"]);
      return typeof entry["schedule_id"] === "string" && scope
        ? [{ schedule_id: entry["schedule_id"], scope }]
        : [];
    }),
    tables: tables.flatMap((entry) => {
      const scope = scopeOf(entry["scope"]);
      return typeof entry["table_id"] === "string" && scope
        ? [{ table_id: entry["table_id"], scope }]
        : [];
    }),
    quantitative_scopes: quantitatives.flatMap((entry) => {
      const scope = scopeOf(entry["selector"]);
      return typeof entry["scope"] === "string" && scope
        ? [{ scope_id: entry["scope"], scope }]
        : [];
    }),
  };
}

// ── Lecture des sorties amont ──────────────────────────────────────────────

/** Index local → bâtiment / niveau, depuis les zones de l'Agent 3. */
function spaceLocations(zones: unknown): Map<string, { building: string | null; level: string | null }> {
  const index = new Map<string, { building: string | null; level: string | null }>();

  for (const zone of listOf(zones, "zones")) {
    const spaces = Array.isArray(zone["spaces"]) ? zone["spaces"] : [];
    for (const space of spaces) {
      if (typeof space !== "string" || index.has(space)) continue;
      index.set(space, {
        building: typeof zone["building"] === "string" ? zone["building"] : null,
        level: typeof zone["level"] === "string" ? zone["level"] : null,
      });
    }
  }

  return index;
}

interface PlacementLot {
  space_id: string;
  equipment_type: string;
  quantity: number;
  phase: string | null;
  zone_detection: string | null;
}

function placementLots(placements: unknown): PlacementLot[] {
  return listOf(placements, "placement_specifications").flatMap((entry): PlacementLot[] => {
    const spaceId = typeof entry["space_id"] === "string" ? entry["space_id"] : null;
    if (!spaceId) return [];

    const equipment = Array.isArray(entry["equipment"]) ? entry["equipment"] : [];
    return equipment.flatMap((item): PlacementLot[] => {
      const line = asRecord(item);
      const quantity = line ? numeric(line["quantity"]) : 0;
      if (!line || quantity <= 0) return [];

      const shared = asRecord(line["shared_parameters"]) ?? {};
      return [
        {
          space_id: spaceId,
          equipment_type: String(line["equipment_type"] ?? "inconnu"),
          quantity,
          phase: suffixed(shared, "_Phase"),
          zone_detection: suffixed(shared, "_Zone_Detection"),
        },
      ];
    });
  });
}

interface AddressedUnit {
  equipment_ref: string;
  equipment_type: string;
  space_id: string;
  loop_id: string | null;
  address: string | null;
  zone_detection: string | null;
}

function addressedUnits(addressing: unknown): AddressedUnit[] {
  return listOf(addressing, "addressing").flatMap((loop): AddressedUnit[] => {
    const loopId = typeof loop["loop_id"] === "string" ? loop["loop_id"] : null;
    const points = Array.isArray(loop["points"]) ? loop["points"] : [];

    return points.flatMap((item): AddressedUnit[] => {
      const point = asRecord(item);
      if (!point || typeof point["equipment_ref"] !== "string") return [];
      const shared = asRecord(point["shared_parameters"]) ?? {};

      return [
        {
          equipment_ref: point["equipment_ref"],
          equipment_type: String(point["equipment_type"] ?? "inconnu"),
          space_id: String(point["space_id"] ?? ""),
          loop_id: loopId,
          address: typeof point["address"] === "string" ? point["address"] : null,
          zone_detection: suffixed(shared, "_Zone_Detection"),
        },
      ];
    });
  });
}

/**
 * Lit un paramètre partagé par son suffixe. Le préfixe est une donnée de
 * projet — le coder en dur ici le figerait pour un seul bureau d'études, ce
 * que toute la plateforme s'emploie à éviter.
 */
function suffixed(shared: Record<string, unknown>, suffix: string): string | null {
  for (const [name, value] of Object.entries(shared)) {
    if (name.endsWith(suffix) && typeof value === "string") return value;
  }
  return null;
}

// ── Utilitaires ────────────────────────────────────────────────────────────

function matches(item: InventoryItem, scope: Scope): boolean {
  if (scope.building && item.building !== scope.building) return false;
  if (scope.level && item.level !== scope.level) return false;
  if (scope.phase && item.phase !== scope.phase) return false;
  if (scope.addressable_only && item.address === null) return false;
  if (scope.equipment_types && !scope.equipment_types.includes(item.equipment_type)) return false;
  return true;
}

function tally(items: InventoryItem[], key: (item: InventoryItem) => string): Record<string, number> {
  return items.reduce<Record<string, number>>((totals, item) => {
    const name = key(item);
    totals[name] = (totals[name] ?? 0) + item.quantity;
    return totals;
  }, {});
}

function total(items: InventoryItem[]): number {
  return items.reduce((count, item) => count + item.quantity, 0);
}

function sum(values: number[]): number {
  return values.reduce((count, value) => count + value, 0);
}

function withoutScopeId(result: QuantitativeResult): Omit<QuantitativeResult, "scope_id"> {
  const { scope_id: _id, ...rest } = result;
  return rest;
}

/**
 * Déclarer un sélecteur, c'est demander au script de compter. Son absence n'est
 * pas un oubli à combler par « tout prendre » : elle signifie que le nombre
 * reste à la charge de l'agent — le cas d'une nomenclature de locaux, qui ne
 * compte pas des équipements. Un sélecteur vide, lui, prend bien tout.
 */
function scopeOf(value: unknown): Scope | null {
  const record = asRecord(value);
  if (!record) return null;

  return {
    ...(typeof record["building"] === "string" ? { building: record["building"] } : {}),
    ...(typeof record["level"] === "string" ? { level: record["level"] } : {}),
    ...(typeof record["phase"] === "string" ? { phase: record["phase"] } : {}),
    ...(record["addressable_only"] === true ? { addressable_only: true } : {}),
    ...(Array.isArray(record["equipment_types"])
      ? {
          equipment_types: record["equipment_types"].filter(
            (entry): entry is string => typeof entry === "string",
          ),
        }
      : {}),
  };
}

function listOf(source: unknown, key: string): Record<string, unknown>[] {
  const record = asRecord(source);
  const list = record?.[key];
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry) => {
    const item = asRecord(entry);
    return item ? [item] : [];
  });
}

function forEachEntry(
  source: unknown,
  key: string,
  visit: (entry: Record<string, unknown>) => void,
): void {
  const record = asRecord(source);
  const list = record?.[key];
  if (!Array.isArray(list)) return;
  for (const entry of list) {
    const item = asRecord(entry);
    if (item) visit(item);
  }
}

function numeric(value: unknown, fallback = 0): number {
  return typeof value === "number" && !Number.isNaN(value) ? value : fallback;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}
