import type { DemoAgentResponse } from "@/data/demo/types";
import { PENDING } from "@/lib/addressing";
import { unitsOfLoop } from "@/data/demo/dc-demo/equipment";

/**
 * Agent 7 — passe 1 : plan d'adressage.
 *
 * Aucune adresse ici, volontairement. Les règles de `constructor-rules.md` sont
 * traduites en paramètres exécutables et chaque adresse porte le marqueur que
 * le script aval remplacera. La passe 2 n'est pas une réponse pré-écrite :
 * `addressing.ts` s'exécute réellement, même en mode démonstration.
 */

const LOOPS = [
  { id: "SDI-DEMO-L01", number: 1, building: "DT01", bus: "1", line: "1" },
  { id: "SDI-DEMO-L02", number: 2, building: "FOH", bus: "1", line: "2" },
];

const addressing = LOOPS.map((loop) => {
  const units = unitsOfLoop(loop.id);

  return {
    loop_id: loop.id,
    loop_number: loop.number,
    network: "SDI",
    building: loop.building,
    bus: loop.bus,
    line: loop.line,
    total_points_addressed: PENDING,
    next_available_address: PENDING,
    points: units.map((unit, index) => ({
      sequence: index + 1,
      equipment_ref: unit.ref,
      space_id: unit.space_id,
      equipment_type: unit.equipment_type,
      address: PENDING,
      shared_parameters: {
        DEMO_Adresse: PENDING,
        DEMO_Boucle: loop.id,
        DEMO_BUS: loop.bus,
        DEMO_Ligne: loop.line,
        DEMO_Zone_Detection: unit.zone_detection,
      },
    })),
  };
});

const plannedPoints = addressing.reduce((total, loop) => total + loop.points.length, 0);

const summary =
  `Plan d'adressage pour ${plannedPoints} points sur ${LOOPS.length} boucles. Règles traduites : ` +
  "format L{loop:02d}-{point:03d}, 200 points maximum par boucle, numéros 1 à 10 réservés aux " +
  "modules système sur toutes les boucles, cadence 1, aucun regroupement par type imposé, buses " +
  "d'extinction déclarées non adressables. Les adresses seront attribuées par le script en passe 2 " +
  "— vérifiez d'abord ces règles.";

const files = {
  "addressing.json": {
      constructor_rules_understood: {
        constructor: "CHUBB Aritech MxPro5 (saisi par le projeteur — valeurs de démonstration)",
        address_format: "L{loop:02d}-{point:03d}",
        max_points_per_loop: 200,
        reserved_ranges: [{ loop: "all", from: 1, to: 10, reason: "modules système" }],
        increment: 1,
        non_addressable_types: ["extinction_nozzle"],
        grouping_by_type: false,
        notes:
          "Aucune règle spécifique aux têtes d'aspiration n'a été fournie : une adresse par tête. " +
          "Certains constructeurs comptent ces têtes pour plusieurs points de charge — à confirmer.",
      },
      addressing,
      warnings: [
        "Têtes d'aspiration comptées pour 1 point de charge. Si le matériel retenu les compte pour davantage, la charge réelle des boucles est sous-estimée.",
        "Aucune règle de regroupement par type reçue : détecteurs, déclencheurs manuels et indicateurs d'action se suivent dans l'ordre de parcours de la boucle.",
        "Les 12 buses d'extinction sont déclarées non adressables, d'après les règles constructeur : elles sont commandées par la centrale d'extinction, pas par la boucle SDI.",
      ],
      qa_report: {
        total_loops_planned: LOOPS.length,
        total_points_planned: plannedPoints,
        ready_for_next_agent: false,
      },
    },
};

export const agent07: DemoAgentResponse = {
  summary,
  files,
  steps: {
    "passe-1": { summary, files },
  },
};
