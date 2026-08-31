import type { DemoAgentResponse } from "@/data/demo/types";
import { UNITS } from "@/data/demo/dc-demo/equipment";

/**
 * Agent 11 — audit final.
 *
 * Le jeu de démonstration contient un écart volontaire : un indicateur d'action
 * présent dans les plans et l'analyse de risques mais absent du synoptique SDI.
 * Le contrôle triangulaire le rattrape — c'est exactement ce à quoi sert cet
 * agent, et le rapport montre le plan de correction qui en découle.
 */

const MISSING_IN_SYNOPTIC = "EQ-SP-00-105-IA-1";
const AUDIT_DATE = "2026-08-10";

/** Une ligne du contrôle triangulaire par type d'équipement et par bâtiment. */
function triangularRows() {
  const buckets = new Map<string, { equipment_type: string; building: string; total: number }>();

  for (const unit of UNITS) {
    const key = `${unit.equipment_type}|${unit.building}`;
    const bucket = buckets.get(key) ?? {
      equipment_type: unit.equipment_type,
      building: unit.building,
      total: 0,
    };
    bucket.total += 1;
    buckets.set(key, bucket);
  }

  const gap = UNITS.find((unit) => unit.ref === MISSING_IN_SYNOPTIC);

  return [...buckets.values()]
    .sort((a, b) => a.equipment_type.localeCompare(b.equipment_type) || a.building.localeCompare(b.building))
    .map((bucket) => {
      const affected =
        gap?.equipment_type === bucket.equipment_type && gap.building === bucket.building;
      const synoptics = affected ? bucket.total - 1 : bucket.total;

      return {
        equipment_type: bucket.equipment_type,
        building: bucket.building,
        quantity_plans_agent8: bucket.total,
        quantity_risk_analysis_agent4: bucket.total,
        quantity_synoptics_agent9: synoptics,
        match: !affected,
        ...(affected
          ? {
              delta: { missing_in_synoptics: [MISSING_IN_SYNOPTIC] },
              correction_pointer: {
                agent: "Agent9",
                action:
                  `${MISSING_IN_SYNOPTIC} figure dans les plans et l'analyse de risques mais pas dans ` +
                  `le synoptique SDI. Vérifier que l'équipement porte bien ses paramètres partagés, ` +
                  `puis régénérer le synoptique.`,
              },
            }
          : {}),
      };
    });
}

const report = {
  audit_metadata: {
    project: "DC-DEMO",
    audit_date: AUDIT_DATE,
    audit_scope: "full_project",
    revit_export_snapshot_date: `${AUDIT_DATE}T09:00:00Z`,
    agents_versions: {
      Agent1: "1.0", Agent2: "1.0", Agent3: "1.0", Agent4: "1.0", Agent5: "1.0",
      Agent6: "1.0", Agent7: "1.0", Agent8: "1.0", Agent9: "1.0", Agent10: "1.0",
    },
  },

  checks: [
    {
      check_id: "C-PARAMS-01",
      category: "parameter_consistency",
      description: "Chaque équipement porte ses paramètres partagés requis en base Revit",
      status: "not_executed",
      affected_count: 0,
      affected_ids: [],
      not_executed_reason:
        "L'export de contrôle Revit n'a pas été fourni : ce contrôle n'a pas pu être exécuté. " +
        "Il exige l'inventaire réel de la maquette, produit par le script Dynamo aval.",
    },
    {
      check_id: "C-ADDRESS-01",
      category: "unaddressed_equipment",
      description: "Chaque équipement adressable a une adresse valide",
      status: "passed",
      affected_count: 0,
      affected_ids: [],
    },
    {
      check_id: "C-ZONING-01",
      category: "unzoned_equipment",
      description: "Chaque équipement adressable appartient à au moins une zone de détection",
      status: "passed",
      affected_count: 0,
    },
    {
      check_id: "C-WIRING-01",
      category: "unwired_equipment",
      description: "Chaque équipement adressable appartient à une boucle atteignable depuis l'ECS",
      status: "passed",
      affected_count: 0,
    },
    {
      check_id: "C-DOUBLONS-01",
      category: "duplicates",
      description: "Aucune adresse en double dans le projet",
      status: "passed",
      affected_count: 0,
    },
    {
      check_id: "C-FAMILIES-01",
      category: "incorrect_families",
      description: "Les familles Revit utilisées correspondent au mapping de l'Agent 5",
      status: "passed",
      affected_count: 0,
    },
    {
      check_id: "C-TRIANGLE-01",
      category: "central_control_triangular",
      description: "Quantitatif plans == analyse de risques == synoptiques (§14 du cahier des charges)",
      status: "failed",
      severity: "blocking",
      affected_count: 1,
      detailed_comparison: { by_type_and_building: triangularRows() },
    },
    {
      check_id: "C-COLLISIONS-01",
      category: "graphical_conflicts",
      description: "Aucune collision entre équipements SSI et autres lots MEP",
      status: "not_executed",
      affected_count: 0,
      affected_ids: [],
      not_executed_reason:
        "La détection de collisions exige la géométrie réelle de la maquette, remontée par le " +
        "script Dynamo aval. Aucun export n'a été fourni : ce contrôle n'a pas pu être exécuté.",
    },
    {
      check_id: "C-REVIT-SYNC-01",
      category: "revit_data_sync",
      description: "Les paramètres écrits en base Revit correspondent aux sorties des agents",
      status: "not_executed",
      affected_count: 0,
      affected_ids: [],
      not_executed_reason:
        "L'export de contrôle Revit n'a pas été fourni : ce contrôle n'a pas pu être exécuté. " +
        "Il exige l'inventaire réel de la maquette, produit par le script Dynamo aval.",
    },
    {
      check_id: "C-INHERITED-01",
      category: "inherited_warnings",
      description: "Warnings hérités des agents amont, non bloquants mais à traiter avant livraison",
      status: "failed",
      severity: "non_blocking",
      affected_count: 4,
      affected_ids: [
        "Agent1 : numéros de feuille en XXXXX, codification SSI non tranchée",
        "Agent3 : agent d'extinction non figé",
        "Agent4 : SP-00-107 activité non précisée (confidence low)",
        "Agent7 : charge des têtes d'aspiration à confirmer auprès du constructeur",
      ],
      correction_pointer: {
        agent: "Projeteur",
        action: "Arbitrer ces quatre points avec le BIM Manager et le constructeur avant diffusion au client.",
      },
    },
  ],

  summary: {
    total_checks: 10,
    total_checks_executed: 7,
    checks_passed: 5,
    checks_failed_blocking: 1,
    checks_failed_non_blocking: 1,
    checks_not_executed: 3,
    central_triangular_check: {
      status: "failed",
      total_equipment_delta: 1,
      delta_type: "1 action_indicator manquant dans le synoptique SDI",
      risk_analysis_leg:
        "non comparable : l'Agent 4 ne chiffre que le détecteur principal de chaque local, " +
        "les équipements complémentaires restent en texte libre. La comparaison porte sur deux " +
        "pieds sur trois.",
    },
    delivery_readiness: "NOT_READY",
    delivery_readiness_reason:
      "Le contrôle triangulaire central détecte un écart d'un équipement entre les plans et les " +
      "synoptiques. Trois contrôles sur dix n'ont pas pu être exécutés, faute d'export de contrôle " +
      "Revit. Corrections et export requis avant livraison client.",
  },

  correction_plan: {
    priority_1_blocking: [
      {
        step: 1,
        action:
          `Régénérer le synoptique SDI après vérification des paramètres partagés de ${MISSING_IN_SYNOPTIC} ` +
          `(indicateur d'action du local télécom SP-00-105).`,
        responsible_agent: "Agent9",
        estimated_effort: "low",
      },
      {
        step: 2,
        action: "Relancer l'audit pour confirmer que le contrôle triangulaire passe sur les trois sources.",
        responsible_agent: "Agent11",
        estimated_effort: "low",
      },
    ],
    priority_2_non_blocking: [
      {
        step: 3,
        action: "Traiter la collision du détecteur thermique du local CTA (distance minimale aux soufflages).",
        responsible_agent: "Agent5",
        estimated_effort: "low",
      },
      {
        step: 4,
        action: "Arbitrer les 4 warnings hérités des agents amont avec le BIM Manager et le constructeur.",
        responsible_agent: "Projeteur",
        estimated_effort: "medium",
      },
    ],
  },

  warnings: [
    "Trois contrôles sur dix n'ont pas pu être exécutés : ils exigent l'export de contrôle Revit, que le pont Dynamo ne produit pas encore. Un dossier dont ces contrôles n'ont pas tourné n'est pas prêt à être livré.",
    "Le troisième pied du contrôle triangulaire — le quantitatif de l'analyse de risques — n'est pas comparable : l'Agent 4 laisse les équipements complémentaires en texte libre. La comparaison porte sur deux pieds sur trois.",
  ],
};

const summary =
    "7 contrôles exécutés sur 10 : 5 passés, 1 en échec bloquant, 1 en échec non bloquant. " +
    "3 non exécutés, faute d'export de contrôle Revit.\n\n" +
    "Contrôle triangulaire central : échec — l'indicateur d'action EQ-SP-00-105-IA-1 figure dans " +
    "les plans (Agent 8) et dans l'analyse de risques (Agent 4) mais pas dans le synoptique SDI " +
    "(Agent 9). Écart d'un équipement sur 64.\n\n" +
    "Non bloquant : 4 points de vigilance hérités des agents amont.\n\n" +
    "Décision : NOT_READY — l'écart triangulaire, et trois contrôles qui n'ont pas pu tourner.";

const files = {
    "audit_report.json": report,
    [`audit_reports/audit-${AUDIT_DATE}_09h00.json`]: report,
    "correction_plans/plan-2026-08-10.md": `# Plan de correction — DC-DEMO, audit du ${AUDIT_DATE}

## Priorité 1 — bloquant

1. **Agent 9** — régénérer le synoptique SDI après vérification des paramètres partagés de
   \`${MISSING_IN_SYNOPTIC}\` (indicateur d'action du local télécom SP-00-105).
2. **Agent 11** — relancer l'audit pour confirmer que le contrôle triangulaire passe.

## Priorité 2 — non bloquant

3. **Agent 5** — traiter la collision du détecteur thermique du local CTA : durcir la contrainte
   de distance minimale aux soufflages CVC, puis régénérer.
4. **Projeteur** — arbitrer les 4 warnings hérités (codification des feuilles, agent d'extinction,
   activité du local de stockage, charge des têtes d'aspiration).

## Rappel

L'Agent 11 ne corrige rien et ne relance aucun agent. Ce plan est un ordre de travail :
c'est le projeteur qui pilote les corrections, puis relance l'audit.
`,
};

export const agent11: DemoAgentResponse = {
  summary,
  files,
  steps: {
    // La passe 1 n'est pas une réponse pré-écrite : c'est `conformity.ts` qui
    // établit les faits. Seule la passe 2 — le rapport et le plan de
    // correction — est rédigée ici.
    "passe-2": { summary, files },
  },
};
