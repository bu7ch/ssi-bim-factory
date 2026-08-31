import type { DemoAgentResponse } from "@/data/demo/types";

/**
 * Agent 5 — règles de placement. L'agent dit **comment** placer, jamais **où** :
 * les coordonnées finales restent calculées par Dynamo à partir de la géométrie
 * réelle du local.
 */

interface EquipmentSpec {
  equipment_type: string;
  revit_family: string;
  revit_type: string;
  quantity: number | string;
  placement_rules: Record<string, unknown>;
  shared_parameters: Record<string, string>;
  justification: string;
  to_validate: boolean;
}

const CEILING_GRID = {
  location: "ceiling",
  grid_pattern: "regular",
  distance_from_walls_m: { min: 0.5 },
  distance_from_air_supply_m: { min: 1.0 },
};

const DM_RULES = {
  location: "at_each_exit",
  height_from_floor_m: 1.3,
  distance_from_door_frame_m: { min: 0.3, max: 1.5 },
  side_of_door: "opening_side",
};

const IA_RULES = {
  location: "at_entrance",
  position: "outside_room_if_project_rules_allow",
  fallback_position: "inside_room_near_main_entrance",
  height_from_floor_m: 2.2,
};

function detector(
  type: "smoke_detector_optical" | "heat_detector",
  quantity: number,
  zone: string,
  phase: string,
  space: string,
  justification: string,
): EquipmentSpec {
  const optical = type === "smoke_detector_optical";
  return {
    equipment_type: type,
    revit_family: optical ? "DEMO_SSI_Detection_Optique_Adressable" : "DEMO_SSI_Detection_Thermique_Adressable",
    revit_type: optical ? "DO_STD" : "DT_STD",
    quantity,
    placement_rules: { ...CEILING_GRID, max_spacing_m: optical ? 10.0 : 7.0 },
    shared_parameters: { DEMO_Zone_Detection: zone, DEMO_Phase: phase, DEMO_Space_Ref: space },
    justification,
    to_validate: true,
  };
}

function manualCallPoint(quantity: number, zone: string, phase: string, space: string): EquipmentSpec {
  return {
    equipment_type: "manual_call_point",
    revit_family: "DEMO_SSI_DM_Adressable",
    revit_type: "DM_STD",
    quantity,
    placement_rules: DM_RULES,
    shared_parameters: { DEMO_Zone_Detection: zone, DEMO_Phase: phase, DEMO_Space_Ref: space },
    justification: `Déclencheur manuel à chaque issue selon la règle générale SSI, hauteur 1,30 m. ${quantity} issue(s) relevée(s) dans la maquette architecturale.`,
    to_validate: true,
  };
}

function actionIndicator(zone: string, phase: string, space: string): EquipmentSpec {
  return {
    equipment_type: "action_indicator",
    revit_family: "DEMO_SSI_IA_Adressable",
    revit_type: "IA_STD",
    quantity: 1,
    placement_rules: IA_RULES,
    shared_parameters: { DEMO_Zone_Detection: zone, DEMO_Phase: phase, DEMO_Space_Ref: space },
    justification:
      "Indicateur d'action à l'entrée du local, hors circulation si les règles du projet le permettent. Position exacte déterminée par Dynamo selon la géométrie de l'entrée.",
    to_validate: true,
  };
}

const specifications = [
  {
    space_id: "SP-00-101",
    space_context: { room_name: "Salle serveurs A", surface_m2: 245.3, height_m: 4.0, ceiling_type: "Faux-plafond technique", zones: { ZD: ["ZD-DT01-00-001"], ZMS: ["ZMS-DT01-001"], ZE: ["ZE-DT01-GAZ-001"] } },
    equipment: [
      {
        equipment_type: "aspiration_network",
        revit_family: "DEMO_SSI_Detection_Aspiration",
        revit_type: "ASP_HS_A10",
        quantity: 1,
        placement_rules: {
          network_type: "double_échantillonnage",
          sampling_points: {
            under_ceiling: { grid_pattern: "regular", max_spacing_m: 12.0, distance_from_walls_m: { min: 0.5, max: 6.0 } },
            in_cta_return: { position: "reprise_cta", quantity: 1 },
          },
          detector_unit_location: "local_technique_adjacent",
          constraints: ["Longueur totale de tube ≤ 100 m (limite constructeur)", "Pente descendante 1 % vers les points de purge", "Éviter le croisement avec les gaines CVC principales"],
        },
        shared_parameters: { DEMO_Zone_Detection: "ZD-DT01-00-001", DEMO_Phase: "DEMO.01", DEMO_Space_Ref: "SP-00-101" },
        justification: "Réseau d'aspiration validé par la fiche Agent 4. Grille sous faux-plafond avec espacement 12 m pour une hauteur de 4 m, plus un point d'échantillonnage en reprise CTA pour capter les fumées diluées.",
        to_validate: true,
      },
      manualCallPoint(2, "ZD-DT01-00-001", "DEMO.01", "SP-00-101"),
      actionIndicator("ZD-DT01-00-001", "DEMO.01", "SP-00-101"),
      {
        equipment_type: "extinction_nozzle",
        revit_family: "DEMO_SSI_Extinction_Buse",
        revit_type: "BUSE_STD",
        quantity: 6,
        placement_rules: {
          coverage_basis: "volume_m3",
          reference_note: "Quantité provisoire de 6 buses pour 981 m³, à confirmer par la note de dimensionnement de l'Agent 10.",
          grid_pattern: "regular_ceiling",
          distance_from_walls_m: { min: 0.3 },
          orientation: "vertical_downward",
        },
        shared_parameters: { DEMO_Extinction_Zone: "ZE-DT01-GAZ-001", DEMO_Phase: "DEMO.01", DEMO_Space_Ref: "SP-00-101" },
        justification: "Local en zone d'extinction gaz. L'Agent 5 réserve les emplacements sur une grille régulière ; la quantité définitive dépend du dimensionnement du réservoir (Agent 10).",
        to_validate: true,
      },
    ],
  },
  {
    space_id: "SP-00-102",
    space_context: { room_name: "Salle serveurs B", surface_m2: 245.3, height_m: 4.0, ceiling_type: "Faux-plafond technique", zones: { ZD: ["ZD-DT01-00-002"], ZMS: ["ZMS-DT01-001"], ZE: ["ZE-DT01-GAZ-002"] } },
    equipment: [
      {
        equipment_type: "aspiration_network",
        revit_family: "DEMO_SSI_Detection_Aspiration",
        revit_type: "ASP_HS_A10",
        quantity: 1,
        placement_rules: {
          network_type: "double_échantillonnage",
          sampling_points: {
            under_ceiling: { grid_pattern: "regular", max_spacing_m: 12.0, distance_from_walls_m: { min: 0.5, max: 6.0 } },
            in_cta_return: { position: "reprise_cta", quantity: 1 },
          },
          detector_unit_location: "local_technique_adjacent",
          constraints: ["Longueur totale de tube ≤ 100 m (limite constructeur)", "Pente descendante 1 % vers les points de purge"],
        },
        shared_parameters: { DEMO_Zone_Detection: "ZD-DT01-00-002", DEMO_Phase: "DEMO.01", DEMO_Space_Ref: "SP-00-102" },
        justification: "Configuration symétrique à la salle A, mêmes règles de placement.",
        to_validate: true,
      },
      manualCallPoint(2, "ZD-DT01-00-002", "DEMO.01", "SP-00-102"),
      actionIndicator("ZD-DT01-00-002", "DEMO.01", "SP-00-102"),
      {
        equipment_type: "extinction_nozzle",
        revit_family: "DEMO_SSI_Extinction_Buse",
        revit_type: "BUSE_STD",
        quantity: 6,
        placement_rules: { coverage_basis: "volume_m3", grid_pattern: "regular_ceiling", distance_from_walls_m: { min: 0.3 }, orientation: "vertical_downward" },
        shared_parameters: { DEMO_Extinction_Zone: "ZE-DT01-GAZ-002", DEMO_Phase: "DEMO.01", DEMO_Space_Ref: "SP-00-102" },
        justification: "Quantité alignée sur la salle A, volumes identiques. À confirmer par l'Agent 10.",
        to_validate: true,
      },
    ],
  },
  {
    space_id: "SP-00-103",
    space_context: { room_name: "Local onduleurs", surface_m2: 62.0, height_m: 3.5, ceiling_type: "Dalle brute", zones: { ZD: ["ZD-DT01-00-003"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    equipment: [
      detector("smoke_detector_optical", 2, "ZD-DT01-00-003", "DEMO.01", "SP-00-103", "2 détecteurs optiques en sous-face de dalle, espacement 10 m, conformément à la fiche Agent 4."),
      manualCallPoint(1, "ZD-DT01-00-003", "DEMO.01", "SP-00-103"),
      actionIndicator("ZD-DT01-00-003", "DEMO.01", "SP-00-103"),
    ],
  },
  {
    space_id: "SP-00-104",
    space_context: { room_name: "Local TGBT", surface_m2: 48.0, height_m: 3.5, ceiling_type: "Dalle brute", zones: { ZD: ["ZD-DT01-00-004"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    equipment: [
      detector("heat_detector", 2, "ZD-DT01-00-004", "DEMO.01", "SP-00-104", "Détection thermovélocimétrique, espacement réduit à 7 m compte tenu de la portée moindre du thermique."),
      manualCallPoint(1, "ZD-DT01-00-004", "DEMO.01", "SP-00-104"),
      actionIndicator("ZD-DT01-00-004", "DEMO.01", "SP-00-104"),
    ],
  },
  {
    space_id: "SP-00-105",
    space_context: { room_name: "Local télécom", surface_m2: 24.0, height_m: 3.5, ceiling_type: "Dalle brute", zones: { ZD: ["ZD-DT01-00-005"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    equipment: [
      detector("smoke_detector_optical", 1, "ZD-DT01-00-005", "DEMO.01", "SP-00-105", "Détecteur unique couvrant les 24 m² du local."),
      actionIndicator("ZD-DT01-00-005", "DEMO.01", "SP-00-105"),
    ],
  },
  {
    space_id: "SP-00-106",
    space_context: { room_name: "Circulation technique", surface_m2: 86.0, height_m: 3.4, ceiling_type: "Faux-plafond acoustique", zones: { ZD: ["ZD-DT01-00-006"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    equipment: [
      detector("smoke_detector_optical", 4, "ZD-DT01-00-006", "DEMO.01", "SP-00-106", "Détecteurs répartis le long du cheminement, espacement maximal 10 m."),
      manualCallPoint(2, "ZD-DT01-00-006", "DEMO.01", "SP-00-106"),
    ],
  },
  {
    space_id: "SP-00-107",
    space_context: { room_name: "Local de stockage", surface_m2: 35.0, height_m: 3.4, ceiling_type: null, zones: { ZD: ["ZD-DT01-00-007"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    equipment: [
      detector("smoke_detector_optical", 2, "ZD-DT01-00-007", "DEMO.01", "SP-00-107", "Type de plafond inconnu : Dynamo devra confirmer l'altitude de pose à l'exécution."),
      manualCallPoint(1, "ZD-DT01-00-007", "DEMO.01", "SP-00-107"),
      actionIndicator("ZD-DT01-00-007", "DEMO.01", "SP-00-107"),
    ],
  },
  {
    space_id: "SP-00-108",
    space_context: { room_name: "Accueil", surface_m2: 95.0, height_m: 2.9, ceiling_type: "Faux-plafond acoustique", zones: { ZD: ["ZD-FOH-00-001"], ZMS: ["ZMS-FOH-001"], ZE: [] } },
    equipment: [
      detector("smoke_detector_optical", 4, "ZD-FOH-00-001", "DEMO.02", "SP-00-108", "Répartition régulière dans le volume ouvert de l'accueil."),
      manualCallPoint(2, "ZD-FOH-00-001", "DEMO.02", "SP-00-108"),
      actionIndicator("ZD-FOH-00-001", "DEMO.02", "SP-00-108"),
    ],
  },
  {
    space_id: "SP-01-201",
    space_context: { room_name: "Bureau exploitation", surface_m2: 54.0, height_m: 2.9, ceiling_type: "Faux-plafond acoustique", zones: { ZD: ["ZD-FOH-01-001"], ZMS: ["ZMS-FOH-001"], ZE: [] } },
    equipment: [
      detector("smoke_detector_optical", 3, "ZD-FOH-01-001", "DEMO.02", "SP-01-201", "Trois détecteurs sous faux-plafond, espacement 10 m."),
      manualCallPoint(1, "ZD-FOH-01-001", "DEMO.02", "SP-01-201"),
      actionIndicator("ZD-FOH-01-001", "DEMO.02", "SP-01-201"),
    ],
  },
  {
    space_id: "SP-01-202",
    space_context: { room_name: "Local CTA", surface_m2: 78.0, height_m: 3.8, ceiling_type: "Dalle brute", zones: { ZD: ["ZD-DT01-01-001"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    equipment: [
      detector("heat_detector", 2, "ZD-DT01-01-001", "DEMO.01", "SP-01-202", "Détection thermique, éloignée d'au moins 1 m des soufflages CTA pour éviter le brassage direct."),
      manualCallPoint(1, "ZD-DT01-01-001", "DEMO.01", "SP-01-202"),
      actionIndicator("ZD-DT01-01-001", "DEMO.01", "SP-01-202"),
    ],
  },
  {
    space_id: "SP-01-203",
    space_context: { room_name: "Circulation étage", surface_m2: 62.0, height_m: 2.9, ceiling_type: "Faux-plafond acoustique", zones: { ZD: ["ZD-FOH-01-002"], ZMS: ["ZMS-FOH-001"], ZE: [] } },
    equipment: [
      detector("smoke_detector_optical", 3, "ZD-FOH-01-002", "DEMO.02", "SP-01-203", "Détecteurs répartis le long du dégagement."),
      manualCallPoint(2, "ZD-FOH-01-002", "DEMO.02", "SP-01-203"),
    ],
  },
  {
    space_id: "SP-01-204",
    space_context: { room_name: "Local ECS / SSI", surface_m2: 28.0, height_m: 3.5, ceiling_type: "Dalle brute", zones: { ZD: ["ZD-DT01-01-002"], ZMS: ["ZMS-DT01-001"], ZE: [] } },
    equipment: [
      detector("smoke_detector_optical", 1, "ZD-DT01-01-002", "DEMO.01", "SP-01-204", "Surveillance du local abritant l'ECS."),
      manualCallPoint(1, "ZD-DT01-01-002", "DEMO.01", "SP-01-204"),
      actionIndicator("ZD-DT01-01-002", "DEMO.01", "SP-01-204"),
    ],
  },
];

export const agent05: DemoAgentResponse = {
  summary:
    "Spécifications de placement produites pour 64 équipements sur 12 locaux : 2 réseaux d'aspiration, " +
    "20 détecteurs optiques, 4 détecteurs thermiques, 16 déclencheurs manuels, 10 indicateurs d'action " +
    "et 12 buses d'extinction. Les coordonnées ne sont pas calculées ici : chaque entrée décrit une " +
    "règle que Dynamo applique à la géométrie réelle du local.",
  files: {
    "placement_specifications.json": {
      placement_specifications: specifications,
      warnings: [
        "Quantité de buses d'extinction fixée provisoirement à 6 par salle : à confirmer par la note de dimensionnement de l'Agent 10.",
        "CCTP non fourni : toutes les règles de placement viennent des règles générales SSI et des fiches de l'Agent 4.",
        "SP-00-107 : type de plafond inconnu, l'altitude de pose des détecteurs devra être confirmée à l'exécution Dynamo.",
      ],
      qa_report: {
        total_spaces_processed: 12,
        total_equipment_specified: 64,
        families_missing_in_project: 0,
        spaces_with_incomplete_placement: 0,
        ready_for_next_agent: true,
      },
    },

    "family_mapping.json": {
      family_mapping: {
        smoke_detector_optical: "DEMO_SSI_Detection_Optique_Adressable",
        heat_detector: "DEMO_SSI_Detection_Thermique_Adressable",
        aspiration_network: "DEMO_SSI_Detection_Aspiration",
        aspiration_sampling_point: "DEMO_SSI_Aspiration_PointEchantillonnage",
        manual_call_point: "DEMO_SSI_DM_Adressable",
        action_indicator: "DEMO_SSI_IA_Adressable",
        extinction_nozzle: "DEMO_SSI_Extinction_Buse",
        extinction_reservoir: "DEMO_SSI_Extinction_Reservoir",
      },
      source: "Liste des familles chargées dans la maquette de démonstration",
    },
  },
};
