import type { DemoAgentResponse } from "@/data/demo/types";
import { PENDING } from "@/lib/deliverables";

/**
 * Agent 8 — passe 1 : plan de composition.
 *
 * Aucune ligne recopiée, aucun total. L'agent décide ce que porte chaque
 * livrable — cartouche, légende, champs, tri, groupement — et déclare un
 * **sélecteur** par livrable. Le script aval évalue ces sélecteurs contre les
 * sorties des Agents 3, 5 et 7, remplit les lignes et compte.
 *
 * Un livrable sans sélecteur garde le nombre déclaré par l'agent : c'est le cas
 * de la nomenclature des locaux, qui ne compte pas des équipements.
 */

const CARTOUCHE = {
  state: "PUB",
  revision: "C01",
  revision_date: "2026-08-10",
  designers: "XXX - XXX - XXX",
  modifications: "PREMIÈRE DIFFUSION",
};

const SHEETS = [
  {
    id: "SH-ZON-00",
    title: "Plan de zoning — Niveau 00",
    view: "V-ZON-00",
    legend: "LEG_ZONING_STANDARD",
    // Un plan de zoning représente des périmètres, pas du matériel.
    scope: { equipment_types: [] as string[] },
    expected: 0,
  },
  {
    id: "SH-ZON-01",
    title: "Plan de zoning — Niveau 01",
    view: "V-ZON-01",
    legend: "LEG_ZONING_STANDARD",
    scope: { equipment_types: [] as string[] },
    expected: 0,
  },
  {
    id: "SH-SDI-00",
    title: "Plan SDI — Niveau 00",
    view: "V-SDI-00",
    legend: "LEG_SDI_STANDARD",
    scope: { level: "00", addressable_only: true },
    expected: 35,
  },
  {
    id: "SH-SDI-01",
    title: "Plan SDI — Niveau 01",
    view: "V-SDI-01",
    legend: "LEG_SDI_STANDARD",
    scope: { level: "01", addressable_only: true },
    expected: 17,
  },
  {
    id: "SH-SMSI-00",
    title: "Plan SMSI — Niveau 00",
    view: "V-SMSI-00",
    legend: "LEG_SMSI_STANDARD",
    scope: { level: "00", equipment_types: ["smsi_control_device", "smsi_safety_device"] },
    expected: 0,
  },
  {
    id: "SH-EXT-00",
    title: "Plan extinction — Niveau 00",
    view: "V-EXT-00",
    legend: "LEG_EXTINCTION_STANDARD",
    scope: { level: "00", equipment_types: ["extinction_nozzle"] },
    expected: 12,
  },
  {
    id: "SH-ASP-00",
    title: "Plan détection par aspiration — Niveau 00",
    view: "V-ASP-00",
    legend: "LEG_ASPIRATION_STANDARD",
    scope: { level: "00", equipment_types: ["aspiration_network"] },
    expected: 2,
  },
  {
    id: "SH-CAB-00",
    title: "Plan de câblage — Niveau 00",
    view: "V-CAB-00",
    legend: "LEG_CABLAGE_STANDARD",
    scope: { addressable_only: true },
    expected: 52,
  },
];

const files = {
  "sheets_populated.json": {
    sheets_populated: SHEETS.map((sheet) => ({
      sheet_id: sheet.id,
      sheet_number_from_agent1: "NNNNN",
      cartouche: { ...CARTOUCHE, title: sheet.title, phase: "DEMO.01" },
      views_referenced: [sheet.view],
      legends_placed: [
        {
          legend_id: sheet.legend,
          source_library: "shared-libraries/legend-templates/",
          position: "bottom_right",
        },
      ],
      scope: sheet.scope,
      content_check: {
        equipment_visible_count: PENDING,
        expected_from_agent5: sheet.expected,
        match: PENDING,
      },
    })),
  },

  "schedules_populated.json": {
    schedules_populated: [
      {
        schedule_id: "NOM-SDI-EQUIPEMENTS",
        created_by_agent1: true,
        scope: { addressable_only: true },
        content_specification: {
          filter: "DEMO_Adresse renseignée",
          displayed_fields: [
            "equipment_type",
            "revit_type",
            "DEMO_Adresse",
            "DEMO_Boucle",
            "DEMO_Zone_Detection",
            "space_ref",
            "level",
          ],
          sort_by: ["DEMO_Boucle", "DEMO_Adresse"],
          grouping: "DEMO_Boucle",
          subtotals: true,
        },
        row_count: PENDING,
      },
      {
        schedule_id: "NOM-EXT-EQUIPEMENTS",
        created_by_agent1: true,
        scope: { equipment_types: ["extinction_nozzle"] },
        content_specification: {
          filter: "DEMO_Extinction_Zone renseignée",
          displayed_fields: ["equipment_type", "DEMO_Extinction_Zone", "space_ref", "level"],
          sort_by: ["DEMO_Extinction_Zone"],
          grouping: "DEMO_Extinction_Zone",
          subtotals: true,
        },
        row_count: PENDING,
      },
      {
        // Aucun sélecteur : cette nomenclature liste des locaux, pas des
        // équipements. Le script n'y touche pas, le nombre reste déclaré.
        schedule_id: "NOM-ESPACES",
        created_by_agent1: true,
        content_specification: {
          filter: "espaces SSI validés par l'Agent 2",
          displayed_fields: [
            "room_number",
            "room_name",
            "surface_m2",
            "volume_m3",
            "DEMO_Zone_Detection",
          ],
          sort_by: ["level", "room_number"],
          grouping: "level",
          subtotals: false,
        },
        row_count: 12,
      },
    ],
  },

  "codification_tables.json": {
    codification_tables: [
      {
        table_id: "CODIF-SSI-DEMO",
        title: "Tableau de codification SSI — projet DC-DEMO",
        scope: {},
        displayed_fields: [
          "equipment_ref",
          "address",
          "equipment_type",
          "space_id",
          "level",
          "building",
          "loop_id",
          "zone_detection",
          "phase",
        ],
        rows: PENDING,
        total_rows: PENDING,
      },
    ],
  },

  "quantitatives.json": {
    quantitatives: [
      {
        scope: "project_total",
        selector: {},
        by_type: PENDING,
        by_building: PENDING,
        by_phase: PENDING,
        total_equipment: PENDING,
      },
    ],
    warnings: [
      "Métadonnées de publication non fournies : indice C01 et date du jour appliqués par défaut, initiales des concepteurs à compléter dans brand.ts.",
      "Les plans de zoning n'affichent aucun équipement : c'est leur objet, ils représentent les périmètres de zones.",
      "Le plan SMSI ne porte aucun équipement : aucun dispositif de mise en sécurité n'est implanté sur le jeu de démonstration. Sur un projet réel, une feuille SMSI vide signale une implantation incomplète en Agent 5.",
    ],
    qa_report: {
      total_sheets_expected_from_deliverables_list: SHEETS.length,
      ready_for_next_agent: false,
    },
  },
};

const summary =
  `Plan de composition : ${SHEETS.length} feuilles avec cartouche et légende, 3 nomenclatures, ` +
  "1 tableau de codification, 1 quantitatif global. Chaque livrable porte son sélecteur ; " +
  "les lignes et les totaux seront produits par le script en passe 2, qui confrontera " +
  "l'inventaire de l'Agent 5 aux équipements adressés par l'Agent 7.";

export const agent08: DemoAgentResponse = {
  summary,
  files,
  steps: {
    "passe-1": { summary, files },
  },
};
