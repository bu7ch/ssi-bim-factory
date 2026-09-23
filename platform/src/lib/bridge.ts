import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import "server-only";

import { getAgent, isAgentSlug } from "@/lib/agents";
import { agentOutputDir, outputsDir } from "@/lib/paths";
import { readProjectContext } from "@/lib/projects";

/**
 * Le pont vers Revit.
 *
 * ─────────────────────────────────────────────────────────────────────────
 *  CE QUE CE MODULE FAIT, ET CE QU'IL SE REFUSE À FAIRE
 *
 *  Les agents produisent des spécifications JSON ; un script pyRevit les
 *  exécute dans la maquette. Ce module est la jonction — et rien d'autre.
 *  Il ne transforme aucune spécification, n'en complète aucune, n'en
 *  interprète aucune. Il transporte, il horodate, il archive la réponse.
 *
 *  C'est la même règle que pour `bridge-scripts/` : un maillon qui
 *  « arrangerait » une donnée au passage rendrait le livrable inexplicable —
 *  ce qui part dans la maquette ne serait plus ce que le projeteur a validé.
 *
 *  ── Pourquoi HTTP, et pourquoi localhost ────────────────────────────────
 *  pyRevit expose un serveur de routes **à l'intérieur de Revit** : c'est le
 *  seul endroit d'où l'on peut ouvrir une transaction. La plateforme et Revit
 *  tournent sur le même poste (voir `docs/WINDOWS.md`), l'appel ne quitte
 *  donc jamais la machine. `SSI_BRIDGE_URL` permet d'en changer, mais viser
 *  un autre poste ouvrirait une écriture de maquette non authentifiée sur le
 *  réseau : la plateforme n'a pas d'authentification.
 *
 *  ── Pourquoi un pointeur plutôt que la spécification ────────────────────
 *  La requête ne transporte pas les JSON, elle transporte leur **chemin** et
 *  leur **empreinte SHA-256**. Le script lit les fichiers lui-même et vérifie
 *  qu'ils portent bien les empreintes annoncées. Deux effets : la taille de
 *  la spécification cesse d'être un sujet, et le rapport d'exécution prouve
 *  *quelle version* du fichier est entrée dans la maquette. Sur un livrable
 *  signé, « le script a tourné » ne vaut rien sans « sur ces octets-là ».
 * ─────────────────────────────────────────────────────────────────────────
 */

/** Dossier des artefacts du pont, à la racine des sorties du projet. */
export const BRIDGE_DIR = "_bridge";

/** Inventaire de la maquette réelle, consommé par l'Agent 11. */
export const REVIT_EXPORT_FILE = "revit_export.json";

/** Adresse par défaut du serveur de routes pyRevit. */
const DEFAULT_ENDPOINT = "http://127.0.0.1:48884/ssi";

/** Une sonde doit échouer vite : elle est appelée à chaque affichage. */
const PROBE_TIMEOUT_MS = 2_000;

/** Une exécution peut prendre du temps — créer 8 feuilles n'est pas instantané. */
const EXECUTE_TIMEOUT_MS = 180_000;

export function bridgeEndpoint(): string {
  return (process.env.SSI_BRIDGE_URL ?? DEFAULT_ENDPOINT).replace(/\/$/, "");
}

// ─────────────────────────────────────────────────────────────────────────
//  Ce que le pont sait faire
// ─────────────────────────────────────────────────────────────────────────

export interface BridgeOperation {
  /** Agent auquel l'opération est rattachée dans l'interface. */
  slug: string;
  /** Route appelée côté pyRevit. */
  operation: string;
  label: string;
  /**
   * Spécifications requises. Un nom nu (`views.json`) désigne un fichier de
   * l'agent lui-même ; un nom préfixé (`agent2-creation-espaces/spaces.json`)
   * désigne celui d'un autre agent.
   *
   * Le second cas n'est pas un contournement de la chaîne : implanter demande
   * les règles de l'Agent 5 *et* la géométrie des locaux de l'Agent 2, et les
   * deux sont validées avant d'arriver ici. Ce que le pont refuse, c'est de
   * reconstituer une donnée absente — pas de lire deux dossiers.
   */
  specs: string[];
  /** `false` pour une opération qui n'ouvre aucune transaction. */
  writes: boolean;
  /**
   * Fichier que l'opération rapporte de la maquette, écrit dans `_bridge/`.
   * Renseigné uniquement pour les deux opérations de lecture : le pont ne
   * circule pas que dans un sens.
   */
  produces?: string;
  description: string;
}

/**
 * Ce que la maquette fournit **aux** agents, et non l'inverse.
 *
 * L'Agent 6 refuse de démarrer sans l'inventaire des chemins de câbles
 * existants : il n'a pas à inventer un cheminement dans un bâtiment qu'il ne
 * voit pas. L'Agent 2 est dans le même cas pour les locaux d'architecte —
 * sans cet inventaire il ne peut que proposer des numéros plausibles, qui ne
 * correspondent à rien dans la maquette réelle. Ni l'un ni l'autre n'est la
 * sortie d'un agent — les deux viennent de la maquette, par le pont — d'où
 * cette table, lue par `buildAgentInput`.
 */
export const MODEL_INPUTS: Record<string, { file: string; label: string }> = {
  "agent2-creation-espaces": {
    file: "rooms.json",
    label: "Locaux d'architecte relevés dans la maquette (hôte et maquettes liées)",
  },
  "agent6-cablage": {
    file: "cable_paths.json",
    label: "Chemins de câbles et conduits existants, relevés dans la maquette",
  },
};

/**
 * Ce que le pont sait faire, agent par agent — les onze en sont.
 *
 * ── Deux opérations d'une autre nature ──────────────────────────────────
 * `annotate_risk` (Agent 4) et `write_power_data` (Agent 10) ne sont pas
 * nécessaires au fonctionnement de la chaîne : ces deux agents produisent des
 * **études**, consommées par d'autres agents, et rien dans leurs sorties ne
 * désigne un objet Revit à créer. Leurs opérations *publient* dans la maquette
 * des données qui vivaient dans les seuls JSON — pour qu'un plan se colorie
 * par sensibilité de détection, et qu'une nomenclature recompose le bilan de
 * puissance à partir des équipements réellement posés.
 *
 * La contrepartie est assumée : elles écrivent dans des paramètres que **le
 * pont invente**, faute qu'aucun agent ne les déclare. Ils sont regroupés dans
 * `model.py` (`SUFFIXES_RISQUE`, `SUFFIXES_PUISSANCE`, `SUFFIXES_AES`) et
 * doivent être chargés au projet. Partout ailleurs, le pont refuse d'inventer.
 */
export const BRIDGE_OPERATIONS: BridgeOperation[] = [
  {
    slug: "agent1-preparation-maquette",
    operation: "prepare_model",
    label: "Préparer la maquette",
    specs: ["project_tree.json", "views.json", "sheets.json", "schedules.json"],
    writes: true,
    description:
      "Crée les vues, vues de dessin, gabarits, filtres, feuilles et nomenclatures déclarés " +
      "par l'Agent 1. Ne place aucun équipement.",
  },
  {
    slug: "agent2-creation-espaces",
    operation: "export_rooms",
    label: "Exporter les locaux d'architecte",
    specs: [],
    writes: false,
    produces: "rooms.json",
    description:
      "Inventorie les locaux d'architecte présents dans la maquette hôte et dans les " +
      "maquettes liées, sans rien modifier. À lancer AVANT l'Agent 2 : c'est son entrée, " +
      "sans laquelle il ne peut que proposer des numéros de locaux qui ne correspondent à " +
      "rien dans la maquette réelle.",
  },
  {
    slug: "agent2-creation-espaces",
    operation: "create_spaces",
    label: "Créer les espaces",
    specs: ["spaces.json"],
    writes: true,
    description:
      "Crée un espace MEP par local retenu, à l'emplacement du local d'architecte de même " +
      "numéro, et y écrit le repère de l'espace dont dépend toute la suite de la chaîne.",
  },
  {
    slug: "agent3-zoning",
    operation: "apply_zoning",
    label: "Écrire le zonage",
    specs: ["zones.json", "space_zone_mapping.json"],
    writes: true,
    description:
      "Écrit les zones de détection, de mise en sécurité et d'extinction sur les espaces. " +
      "Ne crée aucun objet : une zone SSI est un paramètre, pas une géométrie.",
  },
  {
    slug: "agent4-analyse-risques",
    operation: "annotate_risk",
    label: "Publier l'analyse de risques",
    specs: ["risk_analysis.json"],
    writes: true,
    description:
      "Porte sur chaque espace le type de local, la surveillance retenue, le type de " +
      "détection et la quantité théorique. Écrit dans des paramètres propres au pont : la " +
      "chaîne n'en a pas besoin, la relecture au plan si.",
  },
  {
    slug: "agent5-implantation",
    operation: "place_equipment",
    label: "Implanter les équipements",
    specs: [
      "placement_specifications.json",
      "family_mapping.json",
      "agent2-creation-espaces/spaces.json",
    ],
    writes: true,
    description:
      "Place les équipements dans chaque local. C'est le script qui calcule les coordonnées, " +
      "à partir du contour réel du local — les agents disent quoi et comment, jamais où.",
  },
  {
    slug: "agent6-cablage",
    operation: "export_cable_paths",
    label: "Exporter les chemins de câbles",
    specs: [],
    writes: false,
    produces: "cable_paths.json",
    description:
      "Inventorie les chemins de câbles et conduits existants, sans rien modifier. À lancer " +
      "AVANT l'Agent 6 : c'est son entrée, et sans elle il travaille sur un inventaire supposé.",
  },
  {
    slug: "agent6-cablage",
    operation: "apply_wiring",
    label: "Écrire le câblage",
    specs: ["networks.json", "agent5-implantation/family_mapping.json"],
    writes: true,
    description:
      "Attache à chaque équipement placé le repère que la chaîne lui donne, et sa boucle. " +
      "C'est ce qui rend l'Agent 7 capable de retrouver un équipement dans la maquette.",
  },
  {
    slug: "agent7-adressage",
    operation: "write_addresses",
    label: "Écrire les adresses",
    specs: ["addressing.json"],
    writes: true,
    description:
      "Écrit adresse, boucle, BUS, ligne et zone sur chaque équipement adressé, retrouvé par " +
      "son repère. Un équipement introuvable est un échec, jamais une adresse posée ailleurs.",
  },
  {
    slug: "agent8-livrables",
    operation: "populate_deliverables",
    label: "Renseigner les livrables",
    specs: ["sheets_populated.json", "schedules_populated.json"],
    writes: true,
    description:
      "Renseigne les cartouches des feuilles et applique tri, groupement et sous-totaux aux " +
      "nomenclatures créées par l'Agent 1.",
  },
  {
    slug: "agent9-synoptiques",
    operation: "draw_synoptics",
    label: "Dessiner les synoptiques",
    specs: ["synoptics.json"],
    writes: true,
    description:
      "Met en page les graphes topologiques et les dessine dans les vues de dessin de " +
      "l'Agent 1 : symboles, liaisons et étiquettes.",
  },
  {
    slug: "agent10-calculs",
    operation: "write_power_data",
    label: "Publier les données électriques",
    specs: ["power_balance_smsi.json", "aes_dimensioning.json"],
    writes: true,
    description:
      "Porte les consommations unitaires sur les types de famille, et le dimensionnement " +
      "AES sur les informations du projet. Une nomenclature Revit peut alors recomposer le " +
      "bilan depuis les équipements réellement posés.",
  },
  {
    slug: "agent11-controle-qualite",
    operation: "control_export",
    label: "Produire l'export de contrôle",
    specs: [],
    writes: false,
    produces: REVIT_EXPORT_FILE,
    description:
      "Inventorie la maquette réelle — équipements présents, paramètres partagés " +
      "effectivement écrits, collisions — sans rien y modifier. C'est la source des trois " +
      "contrôles que l'Agent 11 ne peut pas exécuter sans elle.",
  },
];

/**
 * Les opérations d'un agent, dans l'ordre où elles se lancent. L'Agent 6 en a
 * deux, et l'ordre y est essentiel : l'export des chemins de câbles est son
 * **entrée**, il se lance avant l'agent ; l'écriture du câblage se lance après.
 */
export function operationsFor(slug: string): BridgeOperation[] {
  return BRIDGE_OPERATIONS.filter((entry) => entry.slug === slug);
}

export function operationFor(slug: string, operation: string): BridgeOperation | null {
  return (
    BRIDGE_OPERATIONS.find(
      (entry) => entry.slug === slug && entry.operation === operation,
    ) ?? null
  );
}

// ─────────────────────────────────────────────────────────────────────────
//  Disponibilité
// ─────────────────────────────────────────────────────────────────────────

export interface BridgeDocument {
  title: string;
  path: string | null;
  workshared: boolean;
}

export interface BridgeStatus {
  reachable: boolean;
  /** Renseigné quand le pont ne répond pas, ou répond mal. */
  error: string | null;
  revit_version: string | null;
  pyrevit_version: string | null;
  /** `null` si Revit tourne sans document ouvert. */
  document: BridgeDocument | null;
}

const UNREACHABLE =
  "Le pont pyRevit ne répond pas. Vérifiez que Revit est ouvert, que l'extension SSI est " +
  "installée et que le serveur de routes pyRevit est activé.";

export async function probeBridge(): Promise<BridgeStatus> {
  const empty: BridgeStatus = {
    reachable: false,
    error: null,
    revit_version: null,
    pyrevit_version: null,
    document: null,
  };

  try {
    const response = await fetch(`${bridgeEndpoint()}/status`, {
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!response.ok) {
      return { ...empty, error: `${UNREACHABLE} (HTTP ${response.status})` };
    }

    const body = (await response.json()) as Record<string, unknown>;
    return {
      reachable: true,
      error: null,
      revit_version: text(body["revit_version"]),
      pyrevit_version: text(body["pyrevit_version"]),
      document: documentOf(body["document"]),
    };
  } catch (error) {
    return { ...empty, error: `${UNREACHABLE} (${messageOf(error)})` };
  }
}

// ─────────────────────────────────────────────────────────────────────────
//  Exécution
// ─────────────────────────────────────────────────────────────────────────

export interface SpecDigest {
  /** Clé sous laquelle le script retrouve la spécification : son nom de fichier. */
  name: string;
  /** Chemin relatif à la racine des sorties du projet. */
  path: string;
  sha256: string;
  bytes: number;
}

export interface BridgeJob {
  job_id: string;
  at: string;
  agent: string;
  operation: string;
  client: string;
  project: string;
  /** Chemin absolu de la racine des sorties du projet. */
  outputs_root: string;
  /** Chemin absolu du dossier de sortie de l'agent. */
  outputs_dir: string;
  specs: SpecDigest[];
  shared_parameter_prefix: string;
  /** Un essai à blanc résout et valide tout, sans ouvrir de transaction. */
  dry_run: boolean;
}

export interface BridgeItem {
  /** `view`, `sheet`, `schedule`, `filter`, `view_template`… */
  kind: string;
  /** Identifiant porté par la spécification (`V-ZON-00`). */
  id: string;
  name: string | null;
  /** Motif du saut ou de l'échec. */
  reason: string | null;
  /** ElementId Revit, quand l'élément a été créé. */
  element_id: number | null;
}

export interface BridgeReport {
  job_id: string;
  ok: boolean;
  dry_run: boolean;
  at: string;
  document: BridgeDocument | null;
  created: BridgeItem[];
  skipped: BridgeItem[];
  failed: BridgeItem[];
  trace: string[];
  error: string | null;
}

export interface BridgeOutcome {
  ok: boolean;
  message: string;
  report: BridgeReport | null;
  /** Nom du fichier écrit par le pont, quand l'opération en produit un. */
  produced: string | null;
}

export interface BridgeRunOptions {
  clientId: string;
  projectId: string;
  slug: string;
  operation: string;
  dryRun: boolean;
}

export async function runBridge(options: BridgeRunOptions): Promise<BridgeOutcome> {
  const { clientId, projectId, slug, dryRun } = options;

  if (!isAgentSlug(slug)) {
    return fail(`Agent inconnu : ${slug}.`);
  }

  const operation = operationFor(slug, options.operation);
  if (!operation) {
    return fail(
      `Aucun script de pont nommé « ${options.operation} » pour cet agent. ` +
        `Le pont couvre : ${BRIDGE_OPERATIONS.map((entry) => entry.label).join(", ")}.`,
    );
  }

  const agent = await getAgent(slug);
  const root = outputsDir(clientId, projectId);
  const dir = agentOutputDir(clientId, projectId, agent.produces);

  // Les spécifications sont lues et hachées **avant** l'appel. Une
  // spécification manquante est un refus de démarrer, pas une erreur au
  // milieu d'une transaction ouverte dans la maquette.
  const specs: SpecDigest[] = [];
  const manquants: string[] = [];
  for (const declared of operation.specs) {
    const relative = await resolveSpec(clientId, projectId, agent.produces, declared);
    try {
      const content = await fs.readFile(path.join(root, relative));
      specs.push({
        name: path.basename(relative),
        path: relative,
        sha256: crypto.createHash("sha256").update(content).digest("hex"),
        bytes: content.byteLength,
      });
    } catch {
      manquants.push(declared);
    }
  }

  if (manquants.length > 0) {
    return fail(
      `Spécification incomplète : ${manquants.join(", ")} introuvable(s). ` +
        `Lancez l'agent qui la produit avant d'exécuter dans Revit.`,
    );
  }

  const context = await readProjectContext(clientId, projectId);
  const bridgeDir = path.join(root, BRIDGE_DIR);
  const jobId = await nextJobId(bridgeDir);
  const stem = `${jobId}-${slug}-${operation.operation}`;

  const job: BridgeJob = {
    job_id: jobId,
    at: new Date().toISOString(),
    agent: slug,
    operation: operation.operation,
    client: clientId,
    project: projectId,
    outputs_root: root,
    outputs_dir: dir,
    specs,
    shared_parameter_prefix: context?.sharedParameterPrefix ?? "",
    dry_run: dryRun,
  };

  await writeJson(path.join(bridgeDir, "jobs", `${stem}.json`), job);

  let payload: unknown;
  try {
    const response = await fetch(`${bridgeEndpoint()}/execute`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(job),
      signal: AbortSignal.timeout(EXECUTE_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!response.ok) {
      return fail(`${UNREACHABLE} (HTTP ${response.status})`);
    }
    payload = await response.json();
  } catch (error) {
    return fail(`${UNREACHABLE} (${messageOf(error)})`);
  }

  const report = parseReport(jobId, payload);
  await writeJson(path.join(bridgeDir, "reports", `${stem}.json`), report);

  // Ce que le script rapporte de la maquette est écrit par la plateforme, pas
  // par le script : c'est elle qui sait où l'agent aval ira le chercher, et
  // une seule main sur le fichier vaut mieux que deux.
  let produced: string | null = null;
  const exported = (payload as Record<string, unknown> | null)?.["export"];
  if (report.ok && !dryRun && operation.produces && exported !== undefined && exported !== null) {
    await writeJson(path.join(bridgeDir, operation.produces), exported);
    produced = `${BRIDGE_DIR}/${operation.produces}`;
  }

  return { ok: report.ok, message: summarize(report, operation, produced), report, produced };
}

/**
 * Chemin d'une spécification, relatif à la racine des sorties.
 *
 * Un nom nu appartient à l'agent lui-même ; un nom préfixé du slug d'un autre
 * agent est résolu par le `produces` de celui-ci — jamais par une convention
 * de nommage de dossier, qui se désynchroniserait du jour où un agent change
 * de dossier de sortie.
 */
async function resolveSpec(
  clientId: string,
  projectId: string,
  ownProduces: string,
  declared: string,
): Promise<string> {
  const separator = declared.indexOf("/");
  const folder = (produces: string) => produces.replace(/^outputs\//, "").replace(/\/$/, "");

  if (separator === -1) return path.join(folder(ownProduces), declared);

  const slug = declared.slice(0, separator);
  const name = declared.slice(separator + 1);
  if (!isAgentSlug(slug)) {
    throw new Error(`Spécification déclarée sur un agent inconnu : ${declared}.`);
  }

  const owner = await getAgent(slug);
  return path.join(folder(owner.produces), name);
}

/**
 * Ce que la maquette a rapporté pour cet agent, prêt à être injecté dans son
 * prompt. `null` si le script correspondant n'a jamais tourné.
 */
export async function readModelInput(
  clientId: string,
  projectId: string,
  slug: string,
): Promise<{ label: string; file: string; payload: string } | null> {
  const declared = MODEL_INPUTS[slug];
  if (!declared) return null;

  try {
    const raw = await fs.readFile(
      path.join(outputsDir(clientId, projectId), BRIDGE_DIR, declared.file),
      "utf8",
    );
    // Recompacté comme les sorties d'agents : l'indentation est un tiers de la
    // masse sur un inventaire de plusieurs centaines de tronçons.
    return {
      label: declared.label,
      file: declared.file,
      payload: JSON.stringify(JSON.parse(raw)),
    };
  } catch {
    return null;
  }
}

export interface BridgeOperationState {
  operation: string;
  label: string;
  description: string;
  writes: boolean;
  ready: boolean;
  produces: string | null;
  report: BridgeReport | null;
}

/**
 * L'état des opérations d'un agent, tel que la page l'affiche.
 *
 * `ready` est calculé en regardant les fichiers, pas en supposant qu'un agent
 * validé a produit ce qu'il fallait : une opération peut consommer la sortie
 * d'un autre agent, qui n'a pas forcément tourné.
 */
export async function bridgeOperationStates(
  clientId: string,
  projectId: string,
  slug: string,
): Promise<BridgeOperationState[]> {
  const root = outputsDir(clientId, projectId);

  return Promise.all(
    operationsFor(slug).map(async (operation): Promise<BridgeOperationState> => {
      const agent = await getAgent(slug as Parameters<typeof getAgent>[0]);

      const presents = await Promise.all(
        operation.specs.map(async (declared) => {
          try {
            const relative = await resolveSpec(clientId, projectId, agent.produces, declared);
            await fs.access(path.join(root, relative));
            return true;
          } catch {
            return false;
          }
        }),
      );

      return {
        operation: operation.operation,
        label: operation.label,
        description: operation.description,
        writes: operation.writes,
        ready: presents.every(Boolean),
        produces: operation.produces ?? null,
        report: await readBridgeReports(clientId, projectId, slug, operation.operation),
      };
    }),
  );
}

/** Chemin de l'export de contrôle, qu'il existe ou non. */
export function revitExportPath(clientId: string, projectId: string): string {
  return path.join(outputsDir(clientId, projectId), BRIDGE_DIR, REVIT_EXPORT_FILE);
}

/** Inventaire de la maquette, ou `null` s'il n'a jamais été produit. */
export async function readRevitExport(
  clientId: string,
  projectId: string,
): Promise<unknown | null> {
  try {
    return JSON.parse(await fs.readFile(revitExportPath(clientId, projectId), "utf8"));
  } catch {
    return null;
  }
}

/** Derniers rapports d'exécution, du plus récent au plus ancien. */
export async function readBridgeReports(
  clientId: string,
  projectId: string,
  slug: string,
  operation: string,
): Promise<BridgeReport | null> {
  const dir = path.join(outputsDir(clientId, projectId), BRIDGE_DIR, "reports");

  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch {
    return null;
  }

  const dernier = names
    .filter((name) => name.endsWith(`-${slug}-${operation}.json`))
    .sort()
    .pop();
  if (!dernier) return null;

  try {
    return parseReport("", JSON.parse(await fs.readFile(path.join(dir, dernier), "utf8")));
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────
//  Lecture défensive de la réponse
// ─────────────────────────────────────────────────────────────────────────

/**
 * Le rapport vient d'un processus hors de la plateforme : il est lu comme une
 * entrée non fiable. Un script qui répond de travers doit produire un échec
 * lisible, pas un `undefined` qui se propage jusqu'à l'écran.
 */
function parseReport(jobId: string, payload: unknown): BridgeReport {
  const body = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;

  const created = items(body["created"]);
  const skipped = items(body["skipped"]);
  const failed = items(body["failed"]);
  const declared = body["ok"];

  return {
    job_id: text(body["job_id"]) ?? jobId,
    // Un script qui ne dit pas si ça s'est bien passé n'a pas bien tourné.
    ok: declared === true && failed.length === 0,
    dry_run: body["dry_run"] === true,
    at: text(body["at"]) ?? new Date().toISOString(),
    document: documentOf(body["document"]),
    created,
    skipped,
    failed,
    trace: Array.isArray(body["trace"])
      ? body["trace"].filter((line): line is string => typeof line === "string")
      : [],
    error:
      text(body["error"]) ??
      (declared === true
        ? null
        : "Le script n'a pas confirmé la bonne exécution du travail."),
  };
}

function items(value: unknown): BridgeItem[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry): BridgeItem[] => {
    if (!entry || typeof entry !== "object") return [];
    const record = entry as Record<string, unknown>;
    const id = text(record["id"]);
    if (id === null) return [];

    const elementId = record["element_id"];
    return [
      {
        kind: text(record["kind"]) ?? "élément",
        id,
        name: text(record["name"]),
        reason: text(record["reason"]),
        element_id: typeof elementId === "number" ? elementId : null,
      },
    ];
  });
}

function documentOf(value: unknown): BridgeDocument | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const title = text(record["title"]);
  if (title === null) return null;

  return {
    title,
    path: text(record["path"]),
    workshared: record["workshared"] === true,
  };
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

// ─────────────────────────────────────────────────────────────────────────
//  Utilitaires
// ─────────────────────────────────────────────────────────────────────────

function summarize(
  report: BridgeReport,
  operation: BridgeOperation,
  produced: string | null,
): string {
  if (!report.ok) {
    const detail = report.failed.length > 0
      ? ` ${report.failed.length} élément(s) en échec : ` +
        `${report.failed.slice(0, 5).map((item) => item.id).join(", ")}.`
      : "";
    return `${report.error ?? "Exécution en échec."}${detail}`;
  }

  const parts = [
    report.dry_run
      ? `Essai à blanc : ${report.created.length} élément(s) seraient créés`
      : `${operation.label} — ${report.created.length} élément(s) créé(s)`,
  ];
  if (report.skipped.length > 0) parts.push(`${report.skipped.length} déjà présent(s)`);
  if (produced) parts.push(`inventaire écrit dans ${produced}`);
  if (report.document) parts.push(`maquette « ${report.document.title} »`);

  return `${parts.join(", ")}.`;
}

function fail(message: string): BridgeOutcome {
  return { ok: false, message, report: null, produced: null };
}

async function nextJobId(bridgeDir: string): Promise<string> {
  let names: string[] = [];
  try {
    names = await fs.readdir(path.join(bridgeDir, "jobs"));
  } catch {
    names = [];
  }

  const highest = names.reduce((max, name) => {
    const parsed = Number.parseInt(name.slice(0, 3), 10);
    return Number.isNaN(parsed) ? max : Math.max(max, parsed);
  }, 0);

  return String(highest + 1).padStart(3, "0");
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.name === "TimeoutError" ? "délai dépassé" : error.message;
  }
  return String(error);
}
