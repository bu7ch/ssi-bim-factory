import type { DemoAgentResponse } from "@/data/demo/types";
import { loopOf, unitsOfLoop } from "@/data/demo/dc-demo/equipment";

/**
 * Agent 6 — deux phases avec point d'arrêt entre les deux :
 * phase A propose des scénarios, le projeteur choisit, phase B développe.
 */

const LOOPS = [
  { id: "SDI-DEMO-L01", building: "DT01", phase: "DEMO.01", controller: "Local_ECS_DEMO_N01", length: 420 },
  { id: "SDI-DEMO-L02", building: "FOH", phase: "DEMO.02", controller: "Local_ECS_DEMO_N01", length: 260 },
];

function pointsSequence(loopId: string) {
  return unitsOfLoop(loopId).map((unit, index) => ({
    sequence: index + 1,
    equipment_ref: unit.ref,
    space_id: unit.space_id,
    equipment_type: unit.equipment_type,
    cable_segment_id: `CBL-${loopId}-${String(index + 1).padStart(3, "0")}`,
  }));
}

export const agent06: DemoAgentResponse = {
  summary: "Phase A — trois scénarios topologiques proposés pour le réseau SDI.",
  files: {},
  steps: {
    "phase-a": {
      summary:
        "Trois scénarios pour les 52 équipements adressables. S2 (une boucle par bâtiment) est " +
        "recommandé : il aligne chaque boucle sur une phase du projet, reste très en dessous de la " +
        "limite constructeur de 200 points, et permet une mise en service par phase. " +
        "Indiquez le scénario retenu pour que je produise la spécification complète.",
      files: {
        "topology_scenarios.json": {
          topology_scenarios: [
            {
              scenario_id: "S1",
              label: "Boucle SDI unique pour tout le site",
              network: "SDI",
              strategy: "single_loop",
              loops: [{ loop_id: "SDI-DEMO-L01", building: "DT01+FOH", estimated_points: 52, estimated_length_m: 780 }],
              pros: ["Un seul ECS, câblage le plus court", "Mise en service simple"],
              cons: [
                "La boucle traverse les deux phases DEMO.01 et DEMO.02 : la mise en service d'une phase n'a plus de sens isolément",
                "Une coupure affecte l'ensemble du site",
              ],
              constructor_compatibility: "52 points sur 200 — compatible",
              estimated_total_cable_m: 780,
            },
            {
              scenario_id: "S2",
              label: "Une boucle SDI par bâtiment",
              network: "SDI",
              strategy: "one_loop_per_building",
              loops: [
                { loop_id: "SDI-DEMO-L01", building: "DT01", phase: "DEMO.01", estimated_points: 35, estimated_length_m: 420 },
                { loop_id: "SDI-DEMO-L02", building: "FOH", phase: "DEMO.02", estimated_points: 17, estimated_length_m: 260 },
              ],
              pros: [
                "Une boucle = une phase : mise en service de DEMO.01 sans attendre DEMO.02",
                "Charge par boucle très en dessous de la limite constructeur",
                "Une coupure reste circonscrite à un bâtiment",
              ],
              cons: ["Deux départs de boucle depuis l'ECS", "Pas de redondance de détection"],
              constructor_compatibility: "35 et 17 points sur 200 — compatible",
              estimated_total_cable_m: 680,
            },
            {
              scenario_id: "S3",
              label: "Deux boucles redondantes sur le bâtiment DT01",
              network: "SDI",
              strategy: "two_loops_per_building_redundant",
              loops: [
                { loop_id: "SDI-DEMO-DT01-L1", building: "DT01", phase: "DEMO.01", estimated_points: 18, estimated_length_m: 380, coverage: "salles serveurs" },
                { loop_id: "SDI-DEMO-DT01-L2", building: "DT01", phase: "DEMO.01", estimated_points: 17, estimated_length_m: 350, coverage: "locaux techniques" },
                { loop_id: "SDI-DEMO-FOH-L1", building: "FOH", phase: "DEMO.02", estimated_points: 17, estimated_length_m: 260 },
              ],
              pros: ["Redondance : une coupure n'affecte que la moitié du bâtiment technique", "Découpage aligné sur les phases"],
              cons: ["Câblage sensiblement plus long", "Trois départs de boucle à gérer"],
              constructor_compatibility: "compatible",
              estimated_total_cable_m: 990,
            },
          ],
          recommendation: {
            preferred_scenario: "S2",
            reason:
              "Le site est petit : la redondance de S3 coûte 40 % de câble supplémentaire sans exigence " +
              "de disponibilité formalisée dans les entrées. S1 est écarté car une boucle unique mêlerait " +
              "les phases DEMO.01 et DEMO.02, ce qui interdit une mise en service par phase.",
          },
          warnings: [
            "Limite constructeur de 200 points par boucle issue de constructor-rules.md — aucun scénario ne s'en approche.",
            "Les réseaux SMSI et extinction ne sont pas découpés en scénarios : un seul CMSI et une seule centrale d'extinction sur ce site.",
          ],
        },
      },
    },

    "phase-b": {
      summary:
        "Spécification complète du scénario retenu. 52 équipements adressables répartis sur 2 boucles " +
        "(35 sur DT01, 17 sur FOH), 680 m de câble CR1 estimés. Aucun équipement non câblé, " +
        "aucune boucle ne mélange les phases, tous les chemins référencés existent dans l'inventaire.",
      files: {
        "networks.json": {
          selected_scenario: "S2",
          networks: [
            {
              network: "SDI",
              loops: LOOPS.map((loop) => ({
                loop_id: loop.id,
                building: loop.building,
                phase: loop.phase,
                controller_location: loop.controller,
                cable_type: "CR1 1p9/10 blindé",
                cable_type_source: "règle générale SSI — CCTP non fourni",
                topology: "loop_bidirectional",
                total_points: unitsOfLoop(loop.id).length,
                estimated_length_m: loop.length,
                points_sequence: pointsSequence(loop.id),
                routing: [
                  {
                    cable_segment_id: `CBL-${loop.id}-001`,
                    from: loop.controller,
                    to: pointsSequence(loop.id)[0]?.equipment_ref ?? "",
                    path_sequence: [`CDC-DEMO-${loop.building}-01`, `CDC-DEMO-${loop.building}-02`],
                    estimated_length_m: 24,
                    constraints: [
                      "Séparation minimale de 30 cm avec les courants forts",
                      "Cheminement sur le chemin de câbles courants faibles réservé SSI",
                    ],
                  },
                ],
              })),
            },
            {
              network: "SMSI",
              loops: [
                {
                  loop_id: "SMSI-DEMO-L01",
                  building: "DT01",
                  controller_location: "Local_CMSI_DEMO_N01",
                  cable_type: "CR1 1p9/10",
                  connected_devices: [
                    { device_id: "DAS-DEMO-DESENFUM-001", device_type: "commande_desenfumage" },
                    { device_id: "DAS-DEMO-CLAPETS-001", device_type: "commande_clapets" },
                    { device_id: "DAS-DEMO-ASCENSEUR-001", device_type: "non_stop_ascenseur" },
                  ],
                  routing: [],
                },
              ],
            },
            {
              network: "EXTINCTION",
              loops: [
                {
                  loop_id: "EXT-DEMO-L01",
                  building: "DT01",
                  controller_location: "Local_ECS_DEMO_N01",
                  cable_type: "CR1 1p9/10",
                  connected_devices: [
                    { device_id: "ZE-DT01-GAZ-001", device_type: "zone_extinction" },
                    { device_id: "ZE-DT01-GAZ-002", device_type: "zone_extinction" },
                  ],
                  routing: [],
                },
              ],
            },
          ],
          cable_inventory: {
            total_cables: 52,
            total_length_m: 680,
            by_type: { CR1_1p9_10_blinde: 680, CR1_1p9_10: 120 },
          },
          path_utilization: {
            "CDC-DEMO-DT01-01": { cables_using: 18, estimated_fill_ratio: 0.42 },
            "CDC-DEMO-DT01-02": { cables_using: 12, estimated_fill_ratio: 0.31 },
            "CDC-DEMO-FOH-01": { cables_using: 9, estimated_fill_ratio: 0.24 },
            "CDC-DEMO-FOH-02": { cables_using: 8, estimated_fill_ratio: 0.21 },
          },
          warnings: [
            "Type de câble CR1 retenu par règle générale : le CCTP n'a pas été fourni, à confirmer par le projeteur.",
            "Les buses d'extinction ne sont pas câblées sur la boucle SDI : elles sont commandées par la centrale d'extinction (réseau EXTINCTION).",
          ],
          qa_report: {
            total_equipment_wired: 52,
            unwired_equipment_count: 0,
            loops_within_constructor_limits: true,
            paths_over_capacity: 0,
            phases_mixed_in_loop: false,
            ready_for_next_agent: true,
          },
        },
      },
    },
  },
};

/** Boucle d'appartenance d'un équipement, réutilisée par les Agents 7, 8 et 9. */
export { loopOf };
