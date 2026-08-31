import type { DemoAgentResponse } from "@/data/demo/types";
import { PENDING } from "@/lib/calculator";
import { countByType } from "@/data/demo/dc-demo/equipment";

/**
 * Agent 10 — passe 1 : la spécification du calcul, pas le calcul.
 *
 * Chaque total porte le marqueur `computed_by_downstream_script`. La passe 2
 * n'est pas une réponse pré-écrite : elle est réellement exécutée par
 * `platform/src/lib/calculator.ts`, qui somme, applique le coefficient et
 * choisit le modèle AES dans le catalogue.
 */

const totals = countByType();

/** Consommations unitaires fictives, cohérentes avec les fiches du dossier de démonstration. */
const INVENTORY = [
  { equipment_type: "smoke_detector_optical", revit_type: "DO_STD", constructor_reference: "DEMO-DO-ADR-01", standby_current_ma_unit: 0.35, alarm_current_ma_unit: 6.5 },
  { equipment_type: "heat_detector", revit_type: "DT_STD", constructor_reference: "DEMO-DT-ADR-01", standby_current_ma_unit: 0.35, alarm_current_ma_unit: 6.5 },
  { equipment_type: "manual_call_point", revit_type: "DM_STD", constructor_reference: "DEMO-DM-ADR-01", standby_current_ma_unit: 0.2, alarm_current_ma_unit: 2.5 },
  { equipment_type: "action_indicator", revit_type: "IA_STD", constructor_reference: "DEMO-IA-ADR-01", standby_current_ma_unit: 0.15, alarm_current_ma_unit: 12.0 },
  { equipment_type: "aspiration_network", revit_type: "ASP_HS_A10", constructor_reference: "DEMO-ASP-A10", standby_current_ma_unit: 320, alarm_current_ma_unit: 450 },
  { equipment_type: "extinction_nozzle", revit_type: "BUSE_STD", constructor_reference: "DEMO-BUSE-01", standby_current_ma_unit: 0, alarm_current_ma_unit: 0 },
];

const equipmentInventory = INVENTORY.map((line) => ({
  ...line,
  quantity: totals[line.equipment_type] ?? 0,
  quantity_source: "Agent 5 — filtré par equipment_type",
  current_source: `Fiche technique ${line.constructor_reference} (dossier de démonstration — valeurs fictives)`,
  subtotal_standby_ma: PENDING,
  subtotal_alarm_ma: PENDING,
  ...(line.equipment_type === "extinction_nozzle"
    ? { note: "Équipement passif : aucune consommation propre. Présent dans l'inventaire pour la cohérence quantitative avec l'Agent 5." }
    : {}),
}));

const files = {
  "power_balance_smsi.json": {
    scope: "project_DC_DEMO",
    calculation_method: {
      formula_standby_ma: "SUM(quantity_i × standby_current_ma_i) pour tous les équipements SMSI",
      formula_alarm_ma: "SUM(quantity_i × alarm_current_ma_i) pour tous les équipements SMSI",
      reference_standards: ["NF S 61-940 (AES)", "NF EN 54-4 (alimentations SDI)"],
      safety_coefficient: 1.25,
      safety_coefficient_source: "règle projet par défaut — à confirmer via CCTP",
    },
    equipment_inventory: equipmentInventory,
    totals: {
      total_standby_ma_raw: PENDING,
      total_alarm_ma_raw: PENDING,
      total_standby_ma_with_safety: `${PENDING} (brut × 1.25)`,
      total_alarm_ma_with_safety: `${PENDING} (brut × 1.25)`,
    },
    downstream_script_contract: {
      input: "equipment_inventory[]",
      expected_output: "totals[] avec les valeurs calculées",
      validation: "la somme des sous-totaux doit égaler les totaux ; coefficient de sécurité appliqué de façon homogène",
    },
    warnings: [
      {
        statement:
          "Coefficient de sécurité fixé à 1,25 par règle projet, le CCTP n'imposant pas de valeur.",
        impact:
          "Un coefficient de 1,3 porterait la capacité requise au-dessus de 10 Ah et pourrait changer le modèle d'AES retenu.",
      },
    ],
  },

  "aes_dimensioning.json": {
    requirements: {
      autonomy_standby_hours: 12,
      autonomy_standby_hours_source: "NF S 61-940 — CCTP non fourni",
      autonomy_alarm_minutes: 5,
      autonomy_alarm_minutes_source: "NF S 61-940",
      nominal_voltage_v: 24,
    },
    calculation_method: {
      formula_battery_capacity_ah: "((I_veille × T_veille) + (I_alarme × T_alarme)) × coefficient",
      reference_standards: ["NF S 61-940"],
      additional_considerations: [
        "Vieillissement batterie sur 4 ans intégré au coefficient 1,25",
        "Température du local AES à vérifier (< 25 °C recommandé)",
        "Chute de tension en bout de boucle à vérifier avec les longueurs de l'Agent 6",
      ],
    },
    constructor_aes_catalog: [
      { model: "AES-DEMO-07", capacity_ah: 7 },
      { model: "AES-DEMO-12", capacity_ah: 12 },
      { model: "AES-DEMO-17", capacity_ah: 17 },
      { model: "AES-DEMO-24", capacity_ah: 24 },
      { model: "AES-DEMO-38", capacity_ah: 38 },
    ],
    computation: {
      battery_capacity_ah_required: PENDING,
      battery_capacity_ah_selected: `${PENDING} (arrondi supérieur au catalogue)`,
      aes_model_recommended: `${PENDING} (correspondance dans le catalogue AES)`,
    },
    downstream_script_contract: {
      input: "requirements + totals du bilan de puissance + constructor_aes_catalog",
      expected_output: "capacité batterie + référence du modèle AES",
    },
    warnings: [
      {
        statement:
          "Autonomie de veille retenue à 12 h selon NF S 61-940, le CCTP ne la précisant pas.",
        impact:
          "Une exigence à 24 h doublerait la part veille de la capacité et imposerait l'AES de rang supérieur.",
      },
      "Température du local AES non vérifiée : au-delà de 25 °C, la capacité batterie se dégrade et le dimensionnement est à reprendre.",
    ],
  },

  "aspire_exports/SP-00-101_aspiration.json": {
    aspire_export_id: "ASPIRE-SP-00-101",
    space_id: "SP-00-101",
    equipment_ref: "EQ-SP-00-101-ASP-1",
    network_specification: {
      detector_unit: { model: "ASP_HS_A10", location: "Local technique adjacent à SP-00-101", sensitivity_class: "class_A" },
      sampling_points: {
        count: "computed_by_ASPIRE_after_import",
        layout: "grid_regular_under_ceiling + reprise_CTA",
        spacing_m: 12.0,
        hole_diameter_mm: "computed_by_ASPIRE_after_import",
      },
      pipe_network: { material: "ABS Cl 3", diameter_mm: 25, total_length_m_estimated: 42, branches: "topology_derived_from_layout_rules" },
      environmental_conditions: { temperature_c: 22, airflow_ms: ">1", airflow_source: "hypothèse salle serveurs — à confirmer avec le lot CVC" },
    },
    aspire_target_schema_version: "à confirmer",
  },

  "aspire_exports/SP-00-102_aspiration.json": {
    aspire_export_id: "ASPIRE-SP-00-102",
    space_id: "SP-00-102",
    equipment_ref: "EQ-SP-00-102-ASP-1",
    network_specification: {
      detector_unit: { model: "ASP_HS_A10", location: "Local technique adjacent à SP-00-102", sensitivity_class: "class_A" },
      sampling_points: {
        count: "computed_by_ASPIRE_after_import",
        layout: "grid_regular_under_ceiling + reprise_CTA",
        spacing_m: 12.0,
        hole_diameter_mm: "computed_by_ASPIRE_after_import",
      },
      pipe_network: { material: "ABS Cl 3", diameter_mm: 25, total_length_m_estimated: 42, branches: "topology_derived_from_layout_rules" },
      environmental_conditions: { temperature_c: 22, airflow_ms: ">1", airflow_source: "hypothèse salle serveurs — à confirmer avec le lot CVC" },
    },
    aspire_target_schema_version: "à confirmer",
  },

  "technical_notes/note_power_balance.md": `# Note de bilan de puissance SMSI — projet DC-DEMO

**Statut : partiel, en attente des résultats du script de calcul.**

## Périmètre

Ce bilan couvre les 64 équipements SSI du projet DC-DEMO, bâtiments DT01 et FOH,
phases DEMO.01 et DEMO.02.

## Méthode

Sommation des consommations unitaires issues des fiches techniques constructeur,
multipliées par les quantités validées par l'Agent 5. Coefficient de sécurité de
1,25 appliqué (à confirmer via CCTP).

Le calcul arithmétique n'est pas réalisé par l'agent : il est délégué au script
aval, conformément au contrat décrit dans \`power_balance_smsi.json\`.

## Résultats

- Consommation totale en veille : [en attente du calcul aval] mA
- Consommation totale en alarme : [en attente du calcul aval] mA
- Consommation avec coefficient de sécurité : [en attente du calcul aval] mA

## Hypothèses et limites

- Consommations unitaires : fiches techniques du dossier de démonstration (valeurs fictives)
- Coefficient de sécurité 1,25 par défaut projet — à valider via CCTP
- Chute de tension en bout de boucle non intégrée à ce bilan
- Les buses d'extinction sont des équipements passifs : consommation nulle

## Traçabilité

Inventaire complet et consommations unitaires : voir \`power_balance_smsi.equipment_inventory\`.
`,

  "technical_notes/note_aes.md": `# Note de dimensionnement AES — projet DC-DEMO

**Statut : partiel, en attente des résultats du script de calcul.**

## Exigences

- Autonomie en veille : 12 h (NF S 61-940 — CCTP non fourni)
- Autonomie en alarme : 5 min
- Tension nominale : 24 V

## Méthode

Capacité batterie = ((I_veille × 12 h) + (I_alarme × 5/60 h)) × 1,25

## Résultats

- Capacité requise : [en attente du calcul aval] Ah
- Capacité retenue (arrondi supérieur catalogue) : [en attente du calcul aval] Ah
- Modèle AES recommandé : [en attente du calcul aval]

## Recommandations

- Local AES ventilé, température maintenue sous 25 °C
- Plan de test batterie à définir avec l'exploitant
- Une autonomie de 24 h serait à envisager si le CCTP classe le site comme critique
`,

  "technical_notes/note_aspiration.md": `# Note de dimensionnement des réseaux d'aspiration — projet DC-DEMO

**Statut : délégué à ASPIRE.**

## Approche

Le dimensionnement fin (nombre de trous d'échantillonnage, diamètres, temps de
transport, sensibilité aux points d'échantillonnage) est réalisé par le logiciel
ASPIRE à partir des exports JSON produits par cet agent.

## Périmètre

2 réseaux d'aspiration, un par salle serveurs.

## Livrables

- Exports JSON prêts pour ASPIRE : \`aspire_exports/\`
- Rapports ASPIRE à récupérer après calcul externe et à joindre au dossier
`,
};

export const agent10: DemoAgentResponse = {
  summary:
    "Passe 1 : spécification complète du bilan de puissance (64 équipements, 6 types, 6 fiches " +
    "techniques référencées), du dimensionnement AES (formule NF S 61-940, coefficient 1,25) et " +
    "de 2 exports ASPIRE. Aucun total n'est calculé ici — c'est le rôle du script aval.",
  files,
  steps: {
    "passe-1": {
      summary:
        "Passe 1 : spécification complète du calcul. Tous les totaux portent le marqueur " +
        "computed_by_downstream_script. Notes techniques rédigées en statut partiel.",
      files,
    },
  },
};
