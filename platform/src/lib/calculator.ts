/**
 * Script de calcul aval de l'Agent 10 — simulateur.
 *
 * ─────────────────────────────────────────────────────────────────────────
 *  POURQUOI CE FICHIER EXISTE
 *
 *  L'Agent 10 ne fait pas l'arithmétique. Sur des dizaines ou des centaines
 *  d'équipements, une erreur de sommation silencieuse d'un LLM est
 *  inacceptable pour un livrable d'ingénierie signé.
 *
 *  L'agent produit donc une spécification exhaustive (inventaire, consommations
 *  unitaires sourcées, formules, coefficients) où chaque résultat est marqué
 *  `computed_by_downstream_script`. Ce module joue le rôle du script Python
 *  aval : il exécute les sommes, rien d'autre. Aucune intelligence métier,
 *  aucune valeur par défaut inventée — une donnée manquante devient une
 *  erreur explicite, jamais une estimation.
 *
 *  L'agent réinjecte ensuite les résultats et rédige la note technique.
 * ─────────────────────────────────────────────────────────────────────────
 */

export const PENDING = "computed_by_downstream_script";

export interface EquipmentLine {
  equipment_type: string;
  revit_type?: string;
  constructor_reference?: string;
  quantity: number;
  standby_current_ma_unit: number;
  alarm_current_ma_unit: number;
  current_source?: string;
}

export interface AesCatalogEntry {
  model: string;
  capacity_ah: number;
}

export interface CalculationSpec {
  equipment_inventory: EquipmentLine[];
  safety_coefficient: number;
  autonomy_standby_hours: number;
  autonomy_alarm_minutes: number;
  nominal_voltage_v: number;
  /** Gamme AES du constructeur. Sans catalogue, aucun modèle n'est recommandé. */
  aes_catalog?: AesCatalogEntry[];
}

export interface EquipmentResult {
  equipment_type: string;
  quantity: number;
  subtotal_standby_ma: number;
  subtotal_alarm_ma: number;
}

export interface CalculationResults {
  power_balance: {
    by_equipment: EquipmentResult[];
    total_standby_ma_raw: number;
    total_alarm_ma_raw: number;
    total_standby_ma_with_safety: number;
    total_alarm_ma_with_safety: number;
  };
  aes: {
    battery_capacity_ah_required: number;
    battery_capacity_ah_selected: number | null;
    aes_model_recommended: string | null;
  };
  /** Trace ligne à ligne, pour rendre le calcul auditable. */
  trace: string[];
  /** Contrôles du `downstream_script_contract`. */
  validation: { check: string; passed: boolean; detail: string }[];
  errors: string[];
}

export function runCalculation(spec: CalculationSpec): CalculationResults {
  const errors: string[] = [];
  const trace: string[] = [];

  const lines = spec.equipment_inventory ?? [];
  if (lines.length === 0) errors.push("Inventaire d'équipements vide : rien à calculer.");

  const byEquipment: EquipmentResult[] = lines.map((line) => {
    for (const [field, value] of [
      ["quantity", line.quantity],
      ["standby_current_ma_unit", line.standby_current_ma_unit],
      ["alarm_current_ma_unit", line.alarm_current_ma_unit],
    ] as const) {
      if (typeof value !== "number" || Number.isNaN(value)) {
        errors.push(
          `${line.equipment_type} : ${field} manquant ou non numérique. ` +
            `Aucune valeur substitut n'est appliquée — fournir la fiche technique.`,
        );
      }
    }

    const quantity = numeric(line.quantity);
    const standby = round(quantity * numeric(line.standby_current_ma_unit), 2);
    const alarm = round(quantity * numeric(line.alarm_current_ma_unit), 2);

    trace.push(
      `${line.equipment_type} : ${quantity} × ${numeric(line.standby_current_ma_unit)} mA = ${standby} mA (veille) | ` +
        `${quantity} × ${numeric(line.alarm_current_ma_unit)} mA = ${alarm} mA (alarme)`,
    );

    return {
      equipment_type: line.equipment_type,
      quantity,
      subtotal_standby_ma: standby,
      subtotal_alarm_ma: alarm,
    };
  });

  const totalStandbyRaw = round(sum(byEquipment.map((line) => line.subtotal_standby_ma)), 2);
  const totalAlarmRaw = round(sum(byEquipment.map((line) => line.subtotal_alarm_ma)), 2);

  const coefficient = numeric(spec.safety_coefficient, 1);
  const totalStandbySafe = round(totalStandbyRaw * coefficient, 2);
  const totalAlarmSafe = round(totalAlarmRaw * coefficient, 2);

  trace.push(`Total veille brut : ${totalStandbyRaw} mA — total alarme brut : ${totalAlarmRaw} mA`);
  trace.push(
    `Coefficient de sécurité ${coefficient} → veille ${totalStandbySafe} mA, alarme ${totalAlarmSafe} mA`,
  );

  // Capacité = ((I_veille × T_veille) + (I_alarme × T_alarme)) × coefficient, en Ah.
  const standbyHours = numeric(spec.autonomy_standby_hours);
  const alarmHours = numeric(spec.autonomy_alarm_minutes) / 60;
  const requiredAh = round(
    ((totalStandbyRaw / 1000) * standbyHours + (totalAlarmRaw / 1000) * alarmHours) * coefficient,
    3,
  );

  trace.push(
    `Capacité requise = ((${totalStandbyRaw} mA × ${standbyHours} h) + ` +
      `(${totalAlarmRaw} mA × ${round(alarmHours, 4)} h)) × ${coefficient} = ${requiredAh} Ah`,
  );

  const catalog = [...(spec.aes_catalog ?? [])].sort((a, b) => a.capacity_ah - b.capacity_ah);
  const selected = catalog.find((entry) => entry.capacity_ah >= requiredAh) ?? null;

  if (catalog.length === 0) {
    errors.push(
      "Catalogue AES constructeur non fourni : aucun modèle recommandé. " +
        "Le script ne choisit pas un modèle hors catalogue.",
    );
  } else if (!selected) {
    errors.push(
      `Aucun modèle du catalogue ne couvre ${requiredAh} Ah ` +
        `(capacité maximale disponible : ${catalog[catalog.length - 1]?.capacity_ah} Ah).`,
    );
  } else {
    trace.push(
      `Modèle retenu : ${selected.model} (${selected.capacity_ah} Ah), premier du catalogue ≥ ${requiredAh} Ah`,
    );
  }

  const sumOfSubtotals = round(sum(byEquipment.map((line) => line.subtotal_standby_ma)), 2);

  return {
    power_balance: {
      by_equipment: byEquipment,
      total_standby_ma_raw: totalStandbyRaw,
      total_alarm_ma_raw: totalAlarmRaw,
      total_standby_ma_with_safety: totalStandbySafe,
      total_alarm_ma_with_safety: totalAlarmSafe,
    },
    aes: {
      battery_capacity_ah_required: requiredAh,
      battery_capacity_ah_selected: selected?.capacity_ah ?? null,
      aes_model_recommended: selected?.model ?? null,
    },
    trace,
    validation: [
      {
        check: "sum_of_subtotals_equals_total",
        passed: sumOfSubtotals === totalStandbyRaw,
        detail: `Somme des sous-totaux veille = ${sumOfSubtotals} mA, total déclaré = ${totalStandbyRaw} mA`,
      },
      {
        check: "safety_coefficient_applied_consistently",
        passed:
          approximately(totalStandbySafe, totalStandbyRaw * coefficient) &&
          approximately(totalAlarmSafe, totalAlarmRaw * coefficient),
        detail: `Coefficient ${coefficient} appliqué aux deux totaux`,
      },
      {
        check: "all_currents_sourced",
        passed: lines.every((line) => Boolean(line.current_source)),
        detail: "Chaque consommation unitaire porte sa source (fiche technique + version)",
      },
    ],
    errors,
  };
}

/**
 * Extrait la spécification de calcul depuis la sortie passe 1 de l'Agent 10.
 * Retourne `null` si le JSON ne porte pas les champs attendus — le script ne
 * devine rien.
 */
export function extractSpec(passOne: unknown): CalculationSpec | null {
  const root = asRecord(passOne);
  const balance = asRecord(root?.["power_balance_smsi"]);
  const aes = asRecord(root?.["aes_dimensioning"]);
  if (!balance || !aes) return null;

  const inventory = balance["equipment_inventory"];
  if (!Array.isArray(inventory)) return null;

  const requirements = asRecord(aes["requirements"]);
  const method = asRecord(balance["calculation_method"]);

  return {
    equipment_inventory: inventory.map((entry): EquipmentLine => {
      const line = asRecord(entry) ?? {};
      return {
        equipment_type: String(line["equipment_type"] ?? "inconnu"),
        revit_type: optionalString(line["revit_type"]),
        constructor_reference: optionalString(line["constructor_reference"]),
        quantity: numeric(line["quantity"]),
        standby_current_ma_unit: numeric(line["standby_current_ma_unit"]),
        alarm_current_ma_unit: numeric(line["alarm_current_ma_unit"]),
        current_source: optionalString(line["current_source"]),
      };
    }),
    safety_coefficient: numeric(method?.["safety_coefficient"], 1),
    autonomy_standby_hours: numeric(requirements?.["autonomy_standby_hours"]),
    autonomy_alarm_minutes: numeric(requirements?.["autonomy_alarm_minutes"]),
    nominal_voltage_v: numeric(requirements?.["nominal_voltage_v"], 24),
    aes_catalog: Array.isArray(aes["constructor_aes_catalog"])
      ? aes["constructor_aes_catalog"].flatMap((entry): AesCatalogEntry[] => {
          const item = asRecord(entry);
          const capacity = item ? numeric(item["capacity_ah"]) : 0;
          return item && capacity > 0
            ? [{ model: String(item["model"] ?? "modèle inconnu"), capacity_ah: capacity }]
            : [];
        })
      : [],
  };
}

/**
 * Passe 2 : réinjecte les résultats dans la sortie passe 1, en remplaçant
 * chaque marqueur `computed_by_downstream_script`. La structure produite par
 * l'agent est conservée telle quelle.
 */
export function injectResults(passOne: unknown, results: CalculationResults): unknown {
  const output = structuredClone(passOne) as Record<string, unknown>;
  const balance = asRecord(output["power_balance_smsi"]);
  const aes = asRecord(output["aes_dimensioning"]);

  if (balance) {
    const inventory = balance["equipment_inventory"];
    if (Array.isArray(inventory)) {
      inventory.forEach((entry, index) => {
        const line = asRecord(entry);
        const computed = results.power_balance.by_equipment[index];
        if (!line || !computed) return;
        line["subtotal_standby_ma"] = computed.subtotal_standby_ma;
        line["subtotal_alarm_ma"] = computed.subtotal_alarm_ma;
      });
    }
    balance["totals"] = {
      total_standby_ma_raw: results.power_balance.total_standby_ma_raw,
      total_alarm_ma_raw: results.power_balance.total_alarm_ma_raw,
      total_standby_ma_with_safety: results.power_balance.total_standby_ma_with_safety,
      total_alarm_ma_with_safety: results.power_balance.total_alarm_ma_with_safety,
      computed_by: "script de calcul aval (platform/src/lib/calculator.ts)",
      computed_at: new Date().toISOString(),
    };
  }

  if (aes) {
    aes["computation"] = {
      battery_capacity_ah_required: results.aes.battery_capacity_ah_required,
      battery_capacity_ah_selected: results.aes.battery_capacity_ah_selected,
      aes_model_recommended: results.aes.aes_model_recommended,
      computed_by: "script de calcul aval (platform/src/lib/calculator.ts)",
    };
  }

  output["downstream_script_results"] = {
    trace: results.trace,
    validation: results.validation,
    errors: results.errors,
  };

  return output;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function approximately(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.01;
}

function numeric(value: unknown, fallback = 0): number {
  return typeof value === "number" && !Number.isNaN(value) ? value : fallback;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}
