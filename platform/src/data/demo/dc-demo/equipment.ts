/**
 * Inventaire unitaire des équipements de DC-DEMO.
 *
 * L'Agent 5 raisonne par quantité et par local ; les Agents 6, 7, 8 et 9
 * raisonnent par équipement individuel. Cette table est la source unique de
 * cette expansion, pour que les quantités restent cohérentes d'un agent à
 * l'autre — c'est précisément ce que l'Agent 11 vérifiera.
 */

export interface EquipmentUnit {
  ref: string;
  space_id: string;
  level: "00" | "01";
  building: "DT01" | "FOH";
  phase: "DEMO.01" | "DEMO.02";
  zone_detection: string;
  equipment_type: string;
  addressable: boolean;
}

interface SpaceRow {
  space_id: string;
  level: "00" | "01";
  building: "DT01" | "FOH";
  phase: "DEMO.01" | "DEMO.02";
  zone: string;
  /** [type d'équipement, code court du repère, quantité] */
  items: [string, string, number][];
}

const ROWS: SpaceRow[] = [
  { space_id: "SP-00-101", level: "00", building: "DT01", phase: "DEMO.01", zone: "ZD-DT01-00-001", items: [["aspiration_network", "ASP", 1], ["manual_call_point", "DM", 2], ["action_indicator", "IA", 1], ["extinction_nozzle", "BUSE", 6]] },
  { space_id: "SP-00-102", level: "00", building: "DT01", phase: "DEMO.01", zone: "ZD-DT01-00-002", items: [["aspiration_network", "ASP", 1], ["manual_call_point", "DM", 2], ["action_indicator", "IA", 1], ["extinction_nozzle", "BUSE", 6]] },
  { space_id: "SP-00-103", level: "00", building: "DT01", phase: "DEMO.01", zone: "ZD-DT01-00-003", items: [["smoke_detector_optical", "DO", 2], ["manual_call_point", "DM", 1], ["action_indicator", "IA", 1]] },
  { space_id: "SP-00-104", level: "00", building: "DT01", phase: "DEMO.01", zone: "ZD-DT01-00-004", items: [["heat_detector", "DT", 2], ["manual_call_point", "DM", 1], ["action_indicator", "IA", 1]] },
  { space_id: "SP-00-105", level: "00", building: "DT01", phase: "DEMO.01", zone: "ZD-DT01-00-005", items: [["smoke_detector_optical", "DO", 1], ["action_indicator", "IA", 1]] },
  { space_id: "SP-00-106", level: "00", building: "DT01", phase: "DEMO.01", zone: "ZD-DT01-00-006", items: [["smoke_detector_optical", "DO", 4], ["manual_call_point", "DM", 2]] },
  { space_id: "SP-00-107", level: "00", building: "DT01", phase: "DEMO.01", zone: "ZD-DT01-00-007", items: [["smoke_detector_optical", "DO", 2], ["manual_call_point", "DM", 1], ["action_indicator", "IA", 1]] },
  { space_id: "SP-00-108", level: "00", building: "FOH", phase: "DEMO.02", zone: "ZD-FOH-00-001", items: [["smoke_detector_optical", "DO", 4], ["manual_call_point", "DM", 2], ["action_indicator", "IA", 1]] },
  { space_id: "SP-01-201", level: "01", building: "FOH", phase: "DEMO.02", zone: "ZD-FOH-01-001", items: [["smoke_detector_optical", "DO", 3], ["manual_call_point", "DM", 1], ["action_indicator", "IA", 1]] },
  { space_id: "SP-01-202", level: "01", building: "DT01", phase: "DEMO.01", zone: "ZD-DT01-01-001", items: [["heat_detector", "DT", 2], ["manual_call_point", "DM", 1], ["action_indicator", "IA", 1]] },
  { space_id: "SP-01-203", level: "01", building: "FOH", phase: "DEMO.02", zone: "ZD-FOH-01-002", items: [["smoke_detector_optical", "DO", 3], ["manual_call_point", "DM", 2]] },
  { space_id: "SP-01-204", level: "01", building: "DT01", phase: "DEMO.01", zone: "ZD-DT01-01-002", items: [["smoke_detector_optical", "DO", 1], ["manual_call_point", "DM", 1], ["action_indicator", "IA", 1]] },
];

/** Les buses d'extinction ne sont pas adressables : elles ne portent pas d'adresse de boucle. */
const NON_ADDRESSABLE = new Set(["extinction_nozzle"]);

export const UNITS: EquipmentUnit[] = ROWS.flatMap((row) =>
  row.items.flatMap(([equipmentType, code, quantity]) =>
    Array.from({ length: quantity }, (_, index) => ({
      ref: `EQ-${row.space_id}-${code}-${index + 1}`,
      space_id: row.space_id,
      level: row.level,
      building: row.building,
      phase: row.phase,
      zone_detection: row.zone,
      equipment_type: equipmentType,
      addressable: !NON_ADDRESSABLE.has(equipmentType),
    })),
  ),
);

/**
 * Boucle SDI d'un équipement : une boucle par bâtiment (scénario S2 retenu).
 * Le découpage par bâtiment garantit qu'une boucle ne traverse jamais deux
 * phases du projet — un mélange de phases est un écart bloquant pour l'Agent 6.
 */
export function loopOf(unit: EquipmentUnit): string {
  return unit.building === "DT01" ? "SDI-DEMO-L01" : "SDI-DEMO-L02";
}

export const ADDRESSABLE = UNITS.filter((unit) => unit.addressable);

export function unitsOfLoop(loopId: string): EquipmentUnit[] {
  return ADDRESSABLE.filter((unit) => loopOf(unit) === loopId);
}

export function countByType(units: EquipmentUnit[] = UNITS): Record<string, number> {
  return units.reduce<Record<string, number>>((totals, unit) => {
    totals[unit.equipment_type] = (totals[unit.equipment_type] ?? 0) + 1;
    return totals;
  }, {});
}

export function countBy(key: "building" | "phase", units: EquipmentUnit[] = UNITS): Record<string, number> {
  return units.reduce<Record<string, number>>((totals, unit) => {
    totals[unit[key]] = (totals[unit[key]] ?? 0) + 1;
    return totals;
  }, {});
}

/** Adresse constructeur au format `L{boucle:02d}-{point:03d}`, plage 1–10 réservée. */
export function addressOf(loopId: string, index: number): string {
  const loopNumber = loopId.endsWith("L01") ? 1 : 2;
  return `L${String(loopNumber).padStart(2, "0")}-${String(index + 11).padStart(3, "0")}`;
}
