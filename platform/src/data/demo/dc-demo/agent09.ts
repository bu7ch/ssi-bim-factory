import type { DemoAgentResponse } from "@/data/demo/types";
import { UNITS, loopOf } from "@/data/demo/dc-demo/equipment";

/**
 * Agent 9 — synoptiques sous forme de graphe topologique + règles de mise en page.
 *
 * Écart volontaire dans le jeu de démonstration : l'indicateur d'action du
 * local télécom manque au synoptique SDI. L'Agent 9 ne le voit pas — il a
 * compté 63 points attendus parce que l'équipement était absent de sa lecture
 * filtrée. C'est l'Agent 11, en croisant avec les plans, qui le rattrape.
 */

const MISSING_FROM_SYNOPTIC = "EQ-SP-00-105-IA-1";

const SYMBOLS: Record<string, string> = {
  aspiration_network: "SYM_ASPIRATION_TETE",
  smoke_detector_optical: "SYM_DETECTEUR_OPTIQUE",
  heat_detector: "SYM_DETECTEUR_THERMIQUE",
  manual_call_point: "SYM_DM",
  action_indicator: "SYM_IA",
  extinction_nozzle: "SYM_BUSE_EXTINCTION",
};

const sdiUnits = UNITS.filter((unit) => unit.addressable && unit.ref !== MISSING_FROM_SYNOPTIC);
const extinctionUnits = UNITS.filter((unit) => unit.equipment_type === "extinction_nozzle");
const aspirationUnits = UNITS.filter((unit) => unit.equipment_type === "aspiration_network");

function endpointNode(ref: string, type: string, spaceId: string, zone: string) {
  return {
    node_id: `N-${ref}`,
    symbol_id: SYMBOLS[type] ?? "SYM_GENERIQUE",
    label: ref,
    role: "endpoint",
    attributes: { space_id: spaceId, zone_detection: zone, equipment_type: type },
  };
}

const LAYOUT = {
  orientation: "top_to_bottom",
  root_position: "top_center",
  grouping: "by_zone_detection",
  loop_representation: "closed_loop_with_visible_return",
  spacing: { node_horizontal_mm: 40, node_vertical_mm: 30, group_padding_mm: 10 },
  edge_style: {
    boucle_aller: { line_pattern: "solid", weight: "medium" },
    boucle_retour: { line_pattern: "dashed", weight: "medium" },
    liaison_logique: { line_pattern: "dot", weight: "thin" },
  },
  labels_visibility: { node_address: true, node_space_name: true, edge_cable_type: true },
  cartridge_position: "bottom_right",
};

export const agent09: DemoAgentResponse = {
  summary:
    "4 synoptiques produits : SDI (51 points sur 2 boucles), SMSI (3 dispositifs de mise en " +
    "sécurité), extinction (2 zones gaz, 12 buses) et aspiration (2 réseaux). Les graphes sont " +
    "dérivés des sorties des Agents 5, 6 et 7 — aucun tracé manuel, une régénération suffit après " +
    "modification du modèle.",
  files: {
    "synoptics.json": {
      synoptics: [
        {
          synoptic_id: "SYN-SDI-DEMO",
          type: "SDI",
          target_drafting_view: "DV_SYN_SDI_DEMO_C01",
          target_drafting_view_source: "Agent 1",
          scope: { building: "DT01+FOH", networks_included: ["SDI-DEMO-L01", "SDI-DEMO-L02"] },
          graph: {
            nodes: [
              {
                node_id: "N-ECS-DEMO",
                symbol_id: "SYM_ECS_STD",
                label: "ECS DC-DEMO",
                role: "root",
                attributes: { location: "Local_ECS_DEMO_N01" },
              },
              ...sdiUnits.map((unit) =>
                endpointNode(unit.ref, unit.equipment_type, unit.space_id, unit.zone_detection),
              ),
            ],
            edges: sdiUnits.map((unit, index) => ({
              edge_id: `E-SDI-${String(index + 1).padStart(3, "0")}`,
              from: index === 0 ? "N-ECS-DEMO" : `N-${sdiUnits[index - 1]?.ref}`,
              to: `N-${unit.ref}`,
              type: "boucle_aller",
              label: loopOf(unit),
              attributes: { cable_type: "CR1 1p9/10 blindé", loop_id: loopOf(unit) },
            })),
          },
          layout_rules: LAYOUT,
          content_check: {
            expected_endpoint_count: sdiUnits.length,
            graph_endpoint_count: sdiUnits.length,
            match: true,
          },
        },
        {
          synoptic_id: "SYN-SMSI-DEMO",
          type: "SMSI",
          target_drafting_view: "DV_SYN_SMSI_DEMO_C01",
          target_drafting_view_source: "Agent 1",
          scope: { building: "DT01" },
          graph: {
            nodes: [
              { node_id: "N-CMSI-DEMO", symbol_id: "SYM_CMSI_STD", label: "CMSI DC-DEMO", role: "root", attributes: { location: "Local_CMSI_DEMO_N01" } },
              { node_id: "N-DAS-DESENFUM", symbol_id: "SYM_DAS_DESENFUMAGE", label: "Désenfumage", role: "endpoint", attributes: { zone_mise_en_securite: "ZMS-DT01-001" } },
              { node_id: "N-DAS-CLAPETS", symbol_id: "SYM_DAS_CLAPET", label: "Clapets coupe-feu", role: "endpoint", attributes: { zone_mise_en_securite: "ZMS-DT01-001" } },
              { node_id: "N-DAS-ASCENSEUR", symbol_id: "SYM_DAS_ASCENSEUR", label: "Non-stop ascenseur", role: "endpoint", attributes: { zone_mise_en_securite: "ZMS-FOH-001" } },
            ],
            edges: [
              { edge_id: "E-SMSI-001", from: "N-CMSI-DEMO", to: "N-DAS-DESENFUM", type: "liaison_logique", label: "Voie de transmission" },
              { edge_id: "E-SMSI-002", from: "N-CMSI-DEMO", to: "N-DAS-CLAPETS", type: "liaison_logique", label: "Voie de transmission" },
              { edge_id: "E-SMSI-003", from: "N-CMSI-DEMO", to: "N-DAS-ASCENSEUR", type: "liaison_logique", label: "Voie de transmission" },
            ],
          },
          layout_rules: { ...LAYOUT, orientation: "left_to_right", grouping: "by_zone_mise_en_securite" },
          content_check: { expected_endpoint_count: 3, graph_endpoint_count: 3, match: true },
        },
        {
          synoptic_id: "SYN-EXT-DEMO",
          type: "Extinction",
          target_drafting_view: "DV_SYN_EXT_DEMO_C01",
          target_drafting_view_source: "Agent 1",
          scope: { building: "DT01" },
          graph: {
            nodes: [
              { node_id: "N-CENTRALE-EXT", symbol_id: "SYM_CENTRALE_EXTINCTION", label: "Centrale extinction", role: "root", attributes: { location: "à renseigner" } },
              { node_id: "G-ZE-001", symbol_id: "SYM_ZONE_GROUP", label: "ZE-DT01-GAZ-001", role: "group", contains_nodes: extinctionUnits.filter((unit) => unit.space_id === "SP-00-101").map((unit) => `N-${unit.ref}`) },
              { node_id: "G-ZE-002", symbol_id: "SYM_ZONE_GROUP", label: "ZE-DT01-GAZ-002", role: "group", contains_nodes: extinctionUnits.filter((unit) => unit.space_id === "SP-00-102").map((unit) => `N-${unit.ref}`) },
              ...extinctionUnits.map((unit) => endpointNode(unit.ref, unit.equipment_type, unit.space_id, unit.zone_detection)),
            ],
            edges: extinctionUnits.map((unit, index) => ({
              edge_id: `E-EXT-${String(index + 1).padStart(3, "0")}`,
              from: unit.space_id === "SP-00-101" ? "G-ZE-001" : "G-ZE-002",
              to: `N-${unit.ref}`,
              type: "liaison_extinction",
              label: "Tuyauterie gaz",
            })),
          },
          layout_rules: { ...LAYOUT, grouping: "by_extinction_zone" },
          content_check: { expected_endpoint_count: extinctionUnits.length, graph_endpoint_count: extinctionUnits.length, match: true },
        },
        {
          synoptic_id: "SYN-ASP-DEMO",
          type: "Aspiration",
          target_drafting_view: "DV_SYN_ASP_DEMO_C01",
          target_drafting_view_source: "Agent 1",
          scope: { building: "DT01" },
          graph: {
            nodes: aspirationUnits.map((unit) =>
              endpointNode(unit.ref, unit.equipment_type, unit.space_id, unit.zone_detection),
            ),
            edges: [],
          },
          layout_rules: { ...LAYOUT, orientation: "left_to_right" },
          content_check: { expected_endpoint_count: aspirationUnits.length, graph_endpoint_count: aspirationUnits.length, match: true },
        },
      ],
      warnings: [
        "Symbole SYM_DAS_ASCENSEUR absent de la bibliothèque de détail 2D : symbole générique utilisé, à valider par le projeteur.",
        "Localisation de la centrale d'extinction non renseignée : nœud racine positionné sans indication de local.",
        "Le tracé fin des tubes d'aspiration n'est pas représenté : il relève du dimensionnement ASPIRE (Agent 10).",
      ],
      qa_report: {
        total_synoptics_produced: 4,
        total_synoptics_expected: 4,
        total_distinct_equipment_represented: sdiUnits.length + extinctionUnits.length,
        cross_check_with_agent5: "match",
        cross_check_with_agent6: "match",
        cross_check_with_agent7: "match",
        ready_for_next_agent: true,
      },
    },
  },
};
