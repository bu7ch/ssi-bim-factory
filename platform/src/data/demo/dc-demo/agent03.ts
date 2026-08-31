import type { DemoAgentResponse } from "@/data/demo/types";

/** Agent 3 — zoning : une ZD par local, une ZMS par bâtiment, une ZE par salle serveurs. */
export const agent03: DemoAgentResponse = {
  summary:
    "12 Zones de Détection (une par local, règle par défaut en l'absence de regroupement autorisé " +
    "par le CCTP), 2 Zones de Mise en Sécurité (une par bâtiment) et 2 Zones d'Extinction gaz " +
    "sur les salles serveurs marquées gas_extinction_zone par l'Agent 2. Tous les espaces ont " +
    "au moins une ZD, aucune zone ne traverse un bâtiment, aucune ne mélange les phases.",
  files: {
    "zones.json": {
      zones: [
        { id: "ZD-DT01-00-001", type: "ZD", label: "ZD 001 — Salle serveurs A", building: "DT01", level: "00", spaces: ["SP-00-101"], rule_applied: "one_zd_per_room", rule_source: "règle par défaut — CCTP non fourni", shared_parameters: { DEMO_Zone_Detection: "ZD-DT01-00-001", DEMO_Phase: "DEMO.01" } },
        { id: "ZD-DT01-00-002", type: "ZD", label: "ZD 002 — Salle serveurs B", building: "DT01", level: "00", spaces: ["SP-00-102"], rule_applied: "one_zd_per_room", rule_source: "règle par défaut — CCTP non fourni", shared_parameters: { DEMO_Zone_Detection: "ZD-DT01-00-002", DEMO_Phase: "DEMO.01" } },
        { id: "ZD-DT01-00-003", type: "ZD", label: "ZD 003 — Local onduleurs", building: "DT01", level: "00", spaces: ["SP-00-103"], rule_applied: "one_zd_per_room", rule_source: "règle par défaut", shared_parameters: { DEMO_Zone_Detection: "ZD-DT01-00-003", DEMO_Phase: "DEMO.01" } },
        { id: "ZD-DT01-00-004", type: "ZD", label: "ZD 004 — Local TGBT", building: "DT01", level: "00", spaces: ["SP-00-104"], rule_applied: "one_zd_per_room", rule_source: "règle par défaut", shared_parameters: { DEMO_Zone_Detection: "ZD-DT01-00-004", DEMO_Phase: "DEMO.01" } },
        { id: "ZD-DT01-00-005", type: "ZD", label: "ZD 005 — Local télécom", building: "DT01", level: "00", spaces: ["SP-00-105"], rule_applied: "one_zd_per_room", rule_source: "règle par défaut", shared_parameters: { DEMO_Zone_Detection: "ZD-DT01-00-005", DEMO_Phase: "DEMO.01" } },
        { id: "ZD-DT01-00-006", type: "ZD", label: "ZD 006 — Circulation technique", building: "DT01", level: "00", spaces: ["SP-00-106"], rule_applied: "one_zd_per_room", rule_source: "règle par défaut", shared_parameters: { DEMO_Zone_Detection: "ZD-DT01-00-006", DEMO_Phase: "DEMO.01" } },
        { id: "ZD-DT01-00-007", type: "ZD", label: "ZD 007 — Local de stockage", building: "DT01", level: "00", spaces: ["SP-00-107"], rule_applied: "one_zd_per_room", rule_source: "règle par défaut", shared_parameters: { DEMO_Zone_Detection: "ZD-DT01-00-007", DEMO_Phase: "DEMO.01" } },
        { id: "ZD-FOH-00-001", type: "ZD", label: "ZD 008 — Accueil", building: "FOH", level: "00", spaces: ["SP-00-108"], rule_applied: "one_zd_per_room", rule_source: "règle par défaut", shared_parameters: { DEMO_Zone_Detection: "ZD-FOH-00-001", DEMO_Phase: "DEMO.02" } },
        { id: "ZD-FOH-01-001", type: "ZD", label: "ZD 009 — Bureau exploitation", building: "FOH", level: "01", spaces: ["SP-01-201"], rule_applied: "one_zd_per_room", rule_source: "règle par défaut", shared_parameters: { DEMO_Zone_Detection: "ZD-FOH-01-001", DEMO_Phase: "DEMO.02" } },
        { id: "ZD-DT01-01-001", type: "ZD", label: "ZD 010 — Local CTA", building: "DT01", level: "01", spaces: ["SP-01-202"], rule_applied: "one_zd_per_room", rule_source: "règle par défaut", shared_parameters: { DEMO_Zone_Detection: "ZD-DT01-01-001", DEMO_Phase: "DEMO.01" } },
        { id: "ZD-FOH-01-002", type: "ZD", label: "ZD 011 — Circulation étage", building: "FOH", level: "01", spaces: ["SP-01-203"], rule_applied: "one_zd_per_room", rule_source: "règle par défaut", shared_parameters: { DEMO_Zone_Detection: "ZD-FOH-01-002", DEMO_Phase: "DEMO.02" } },
        { id: "ZD-DT01-01-002", type: "ZD", label: "ZD 012 — Local ECS / SSI", building: "DT01", level: "01", spaces: ["SP-01-204"], rule_applied: "one_zd_per_room", rule_source: "règle par défaut", shared_parameters: { DEMO_Zone_Detection: "ZD-DT01-01-002", DEMO_Phase: "DEMO.01" } },

        { id: "ZMS-DT01-001", type: "ZMS", label: "ZMS 001 — Bâtiment DT01", building: "DT01", level: "ZZ", spaces: ["SP-00-101", "SP-00-102", "SP-00-103", "SP-00-104", "SP-00-105", "SP-00-106", "SP-00-107", "SP-01-202", "SP-01-204"], rule_applied: "one_zms_per_building", rule_source: "règle projet par défaut — à valider avec le CCFSSI" },
        { id: "ZMS-FOH-001", type: "ZMS", label: "ZMS 002 — Bâtiment FOH", building: "FOH", level: "ZZ", spaces: ["SP-00-108", "SP-01-201", "SP-01-203"], rule_applied: "one_zms_per_building", rule_source: "règle projet par défaut — à valider avec le CCFSSI" },

        { id: "ZE-DT01-GAZ-001", type: "ZE", extinction_agent: "Gaz inerte (agent à confirmer)", label: "ZE gaz 001 — Salle serveurs A", building: "DT01", level: "00", spaces: ["SP-00-101"], rule_applied: "one_ze_per_data_hall", rule_source: "marquage gas_extinction_zone de l'Agent 2" },
        { id: "ZE-DT01-GAZ-002", type: "ZE", extinction_agent: "Gaz inerte (agent à confirmer)", label: "ZE gaz 002 — Salle serveurs B", building: "DT01", level: "00", spaces: ["SP-00-102"], rule_applied: "one_ze_per_data_hall", rule_source: "marquage gas_extinction_zone de l'Agent 2" },
      ],
      // La forme enrichie est celle que les prompts demandent : un énoncé qui
      // se tranche, et ce qui change si l'hypothèse est fausse. La chaîne
      // simple reste acceptée — le jeu de démonstration montre les deux.
      warnings: [
        {
          statement:
            "Règle « une ZMS par bâtiment » appliquée par défaut, le CCFSSI ne précisant pas le découpage.",
          impact:
            "Un découpage par compartiment coupe-feu porterait les ZMS de 2 à 6 et changerait le câblage de mise en sécurité.",
        },
        {
          statement:
            "Agent d'extinction non figé : le CCTP ne précise pas le gaz retenu pour les 2 ZE.",
          impact:
            "Le choix conditionne le volume de gaz, donc les calculs de l'Agent 10 et les fiches d'exploitation.",
        },
        "Aucune ZDA générée : la notion dépend du matériel constructeur (voir Agent 7).",
      ],
      qa_report: {
        total_zones: { ZD: 12, ZMS: 2, ZE: 2, ZDA: 0 },
        spaces_without_zd: 0,
        spaces_without_zms: 0,
        ready_for_next_agent: true,
      },
    },

    "space_zone_mapping.json": {
      space_zone_mapping: {
        "SP-00-101": { ZD: ["ZD-DT01-00-001"], ZMS: ["ZMS-DT01-001"], ZE: ["ZE-DT01-GAZ-001"] },
        "SP-00-102": { ZD: ["ZD-DT01-00-002"], ZMS: ["ZMS-DT01-001"], ZE: ["ZE-DT01-GAZ-002"] },
        "SP-00-103": { ZD: ["ZD-DT01-00-003"], ZMS: ["ZMS-DT01-001"], ZE: [] },
        "SP-00-104": { ZD: ["ZD-DT01-00-004"], ZMS: ["ZMS-DT01-001"], ZE: [] },
        "SP-00-105": { ZD: ["ZD-DT01-00-005"], ZMS: ["ZMS-DT01-001"], ZE: [] },
        "SP-00-106": { ZD: ["ZD-DT01-00-006"], ZMS: ["ZMS-DT01-001"], ZE: [] },
        "SP-00-107": { ZD: ["ZD-DT01-00-007"], ZMS: ["ZMS-DT01-001"], ZE: [] },
        "SP-00-108": { ZD: ["ZD-FOH-00-001"], ZMS: ["ZMS-FOH-001"], ZE: [] },
        "SP-01-201": { ZD: ["ZD-FOH-01-001"], ZMS: ["ZMS-FOH-001"], ZE: [] },
        "SP-01-202": { ZD: ["ZD-DT01-01-001"], ZMS: ["ZMS-DT01-001"], ZE: [] },
        "SP-01-203": { ZD: ["ZD-FOH-01-002"], ZMS: ["ZMS-FOH-001"], ZE: [] },
        "SP-01-204": { ZD: ["ZD-DT01-01-002"], ZMS: ["ZMS-DT01-001"], ZE: [] },
      },
    },
  },
};
