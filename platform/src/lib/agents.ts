import fs from "node:fs/promises";
import path from "node:path";
import "server-only";

import { agentsDir } from "@/lib/paths";
import { asArray, asString, parseFrontmatter } from "@/lib/frontmatter";

/**
 * Chargement des 11 prompts d'agents depuis `.claude/agents/`.
 *
 * Les prompts sont relus à chaque requête (aucun cache) : éditer un fichier
 * markdown suffit à changer le comportement de l'agent, sans redémarrage.
 *
 * Ajouter un agent (ex. un Agent 12 « génération DOE ») demande de créer le
 * fichier markdown, de l'ajouter à ACTIVE_SLUGS, PRETTY_NAMES, ROLES et
 * AGENT_UI ci-dessous, puis de le déclarer dans le `depends_on` des agents
 * qui le consomment.
 */

/** Ordre d'affichage de la chaîne. L'ordre d'exécution réel vient de `depends_on`. */
export const ACTIVE_SLUGS = [
  "agent1-preparation-maquette",
  "agent2-creation-espaces",
  "agent3-zoning",
  "agent4-analyse-risques",
  "agent5-implantation",
  "agent6-cablage",
  "agent7-adressage",
  "agent8-livrables",
  "agent9-synoptiques",
  "agent10-calculs",
  "agent11-controle-qualite",
] as const;

export type AgentSlug = (typeof ACTIVE_SLUGS)[number];

export const PRETTY_NAMES: Record<AgentSlug, string> = {
  "agent1-preparation-maquette": "Agent 1 — Préparation maquette",
  "agent2-creation-espaces": "Agent 2 — Espaces",
  "agent3-zoning": "Agent 3 — Zoning",
  "agent4-analyse-risques": "Agent 4 — Analyse de risques",
  "agent5-implantation": "Agent 5 — Implantation",
  "agent6-cablage": "Agent 6 — Câblage",
  "agent7-adressage": "Agent 7 — Adressage",
  "agent8-livrables": "Agent 8 — Livrables",
  "agent9-synoptiques": "Agent 9 — Synoptiques",
  "agent10-calculs": "Agent 10 — Calculs",
  "agent11-controle-qualite": "Agent 11 — Contrôle qualité",
};

export const ROLES: Record<AgentSlug, string> = {
  "agent1-preparation-maquette":
    "Crée les contenants vides : arborescence de vues, feuilles, nomenclatures, filtres, gabarits.",
  "agent2-creation-espaces":
    "Constitue la base des espaces — l'unité de référence de tout le reste de la chaîne.",
  "agent3-zoning":
    "Découpe le projet en zones de détection, de mise en sécurité et d'extinction.",
  "agent4-analyse-risques":
    "Produit une fiche d'analyse argumentée par local. Propose, ne décide pas.",
  "agent5-implantation":
    "Produit les règles de placement des équipements et le mapping vers les familles Revit.",
  "agent6-cablage":
    "Propose des scénarios topologiques, puis développe la spécification du scénario retenu.",
  "agent7-adressage":
    "Attribue les adresses selon les règles du constructeur retenu. Aucune limite générique.",
  "agent8-livrables":
    "Peuple les contenants de l'Agent 1 : cartouches, nomenclatures, codification, quantitatifs.",
  "agent9-synoptiques":
    "Génère les graphes topologiques SDI, SMSI, extinction et aspiration.",
  "agent10-calculs":
    "Structure bilan de puissance, dimensionnement AES et exports ASPIRE. Ne fait pas l'arithmétique.",
  "agent11-controle-qualite":
    "Audite la cohérence globale et rend une décision de livraison. Ne modifie rien.",
};

export interface AgentStep {
  id: string;
  label: string;
  description: string;
}

export interface AgentUi {
  /** Libellé court pour les pastilles du tableau de bord. */
  shortLabel: string;
  /** Couleur d'accent Tailwind, par famille métier. */
  accent: "slate" | "sky" | "violet" | "amber" | "emerald" | "rose";
  /** Fichiers JSON attendus dans le dossier de sortie, dans l'ordre d'affichage. */
  outputFiles: string[];
  /**
   * Sous-étapes internes à l'agent. Deux agents en ont :
   * l'Agent 6 (scénarios → choix projeteur → spécification) et
   * l'Agent 10 (spécification → script de calcul → injection des résultats).
   */
  steps?: AgentStep[];
}

export const AGENT_UI: Record<AgentSlug, AgentUi> = {
  "agent1-preparation-maquette": {
    shortLabel: "Maquette",
    accent: "slate",
    outputFiles: ["project_tree.json", "views.json", "sheets.json", "schedules.json"],
  },
  "agent2-creation-espaces": {
    shortLabel: "Espaces",
    accent: "sky",
    outputFiles: ["spaces.json"],
  },
  "agent3-zoning": {
    shortLabel: "Zoning",
    accent: "sky",
    outputFiles: ["zones.json", "space_zone_mapping.json"],
  },
  "agent4-analyse-risques": {
    shortLabel: "Risques",
    accent: "violet",
    outputFiles: ["risk_analysis.json"],
  },
  "agent5-implantation": {
    shortLabel: "Implantation",
    accent: "violet",
    outputFiles: ["placement_specifications.json", "family_mapping.json"],
  },
  "agent6-cablage": {
    shortLabel: "Câblage",
    accent: "amber",
    outputFiles: ["topology_scenarios.json", "networks.json"],
    steps: [
      {
        id: "phase-a",
        label: "Phase A — Scénarios topologiques",
        description:
          "L'agent propose 2 à 4 répartitions sur les boucles, chiffrées, puis s'arrête. Le projeteur choisit.",
      },
      {
        id: "phase-b",
        label: "Phase B — Spécification du scénario retenu",
        description:
          "Chaque équipement est associé à un câble, chaque câble à une séquence de chemins existants.",
      },
    ],
  },
  "agent7-adressage": {
    shortLabel: "Adressage",
    accent: "amber",
    outputFiles: ["addressing.json"],
    steps: [
      {
        id: "passe-1",
        label: "Passe 1 — Plan d'adressage",
        description:
          "Les règles constructeur sont traduites en paramètres exécutables et l'ordre de parcours est repris de l'Agent 6. Les adresses restent en `computed_by_downstream_script`.",
      },
      {
        id: "passe-2",
        label: "Passe 2 — Attribution des adresses",
        description:
          "Le script attribue, saute les plages réservées, contrôle l'unicité et les limites, et rend sa trace.",
      },
    ],
  },
  "agent8-livrables": {
    shortLabel: "Livrables",
    accent: "emerald",
    outputFiles: [
      "sheets_populated.json",
      "schedules_populated.json",
      "codification_tables.json",
      "quantitatives.json",
    ],
    steps: [
      {
        id: "passe-1",
        label: "Passe 1 — Plan de composition",
        description:
          "Cartouches, légendes, champs, tris et groupements. Chaque livrable porte un sélecteur ; lignes et totaux restent en `computed_by_downstream_script`.",
      },
      {
        id: "passe-2",
        label: "Passe 2 — Lignes et quantités",
        description:
          "Le script joint les sorties des Agents 3, 5 et 7, remplit les tableaux, ventile les quantités et exécute le contrôle croisé du §14.",
      },
    ],
  },
  "agent9-synoptiques": {
    shortLabel: "Synoptiques",
    accent: "emerald",
    outputFiles: ["synoptics.json"],
  },
  "agent10-calculs": {
    shortLabel: "Calculs",
    accent: "emerald",
    outputFiles: ["power_balance_smsi.json", "aes_dimensioning.json"],
    steps: [
      {
        id: "passe-1",
        label: "Passe 1 — Spécification du calcul",
        description:
          "Inventaire, consommations unitaires sourcées, formules. Les résultats restent en `computed_by_downstream_script`.",
      },
      {
        id: "passe-2",
        label: "Passe 2 — Injection des résultats",
        description:
          "Le script de calcul exécute l'arithmétique ; l'agent injecte les valeurs et complète les notes techniques.",
      },
    ],
  },
  "agent11-controle-qualite": {
    shortLabel: "Contrôle",
    accent: "rose",
    outputFiles: ["audit_report.json"],
    steps: [
      {
        id: "passe-1",
        label: "Passe 1 — Exécution des contrôles",
        description:
          "Le script établit les faits : complétude, doublons, familles, contrôle triangulaire du §14. Les contrôles qui exigent la maquette ressortent `not_executed`, jamais `passed`.",
      },
      {
        id: "passe-2",
        label: "Passe 2 — Rapport et plan de correction",
        description:
          "L'agent lit les constats et rédige : criticité, agent à reprendre, effort estimé, décision de livraison.",
      },
    ],
  },
};

export interface AgentDefinition {
  slug: AgentSlug;
  /** Rang d'affichage dans la chaîne (1 à 11). */
  order: number;
  /** `name` du header YAML, tel qu'écrit dans le prompt. */
  name: string;
  prettyName: string;
  description: string;
  role: string;
  model: string;
  tools: string[];
  /** Slugs des agents amont, lus depuis `depends_on`. */
  dependsOn: AgentSlug[];
  /** Dossier de sortie relatif au projet, lu depuis `produces`. */
  produces: string;
  /** Documents du projet transmis en texte à l'agent, lus depuis `reads` (voir `documents.ts`). */
  reads: string[];
  /** Corps du prompt, sans le header YAML. */
  prompt: string;
  ui: AgentUi;
}

export function isAgentSlug(value: string): value is AgentSlug {
  return (ACTIVE_SLUGS as readonly string[]).includes(value);
}

/** Charge les 11 agents dans l'ordre de la chaîne. Aucun cache : relu à chaque requête. */
export async function loadAgents(): Promise<AgentDefinition[]> {
  const agents = await Promise.all(ACTIVE_SLUGS.map((slug, index) => loadAgent(slug, index + 1)));
  return agents;
}

export async function getAgent(slug: AgentSlug): Promise<AgentDefinition> {
  const order = ACTIVE_SLUGS.indexOf(slug) + 1;
  return loadAgent(slug, order);
}

async function loadAgent(slug: AgentSlug, order: number): Promise<AgentDefinition> {
  const file = path.join(agentsDir(), `${slug}.md`);

  let source: string;
  try {
    source = await fs.readFile(file, "utf8");
  } catch {
    throw new Error(
      `Prompt introuvable pour ${slug} : ${file}. ` +
        `Vérifiez que .claude/agents/ contient bien les 11 fichiers d'agents.`,
    );
  }

  const { data, body } = parseFrontmatter(source);
  const dependsOn = asArray(data["depends_on"]).filter(isAgentSlug);

  return {
    slug,
    order,
    name: asString(data["name"], PRETTY_NAMES[slug]),
    prettyName: PRETTY_NAMES[slug],
    description: asString(data["description"]),
    role: ROLES[slug],
    model: asString(data["model"], "opus"),
    tools: asString(data["tools"])
      .split(",")
      .map((tool) => tool.trim())
      .filter(Boolean),
    dependsOn,
    produces: asString(data["produces"], `outputs/${String(order).padStart(2, "0")}-${slug}/`),
    reads: asArray(data["reads"]),
    prompt: body.trim(),
    ui: AGENT_UI[slug],
  };
}
