import { type CompositionSources, buildInventory } from "@/lib/deliverables";

/**
 * Script d'audit amont de l'Agent 11 — simulateur.
 *
 * ─────────────────────────────────────────────────────────────────────────
 *  POURQUOI CE FICHIER EXISTE
 *
 *  L'Agent 11 est la dernière porte avant signature. Il constatait lui-même
 *  ses propres contrôles — et en déclarait deux « passed » sur une source qui
 *  n'existe pas (voir plus bas). Un audit rédigé par le modèle qui l'exécute
 *  n'a que la valeur de sa bonne foi.
 *
 *  L'ordre des passes est ici **inverse** de celui des Agents 7, 8 et 10 : les
 *  contrôles ne se déclarent pas, ils sont fixés par le §14 du cahier des
 *  charges. C'est donc le script qui passe en premier et établit les faits ;
 *  l'agent lit ces faits en passe 2 et rédige le rapport et le plan de
 *  correction — pointer l'agent à reprendre et estimer l'effort demande un
 *  jugement, pas un comptage.
 *
 *  ── Ce que le script refuse de constater ────────────────────────────────
 *  Trois contrôles du §14 exigent l'export de contrôle Revit, produit par un
 *  script Dynamo qui inventorie la maquette réelle : paramètres effectivement
 *  écrits en base, correspondance base ↔ JSON, collisions géométriques. Cet
 *  export n'existe pas (`bridge-scripts/` est vide). Ces trois contrôles
 *  ressortent donc `not_executed`, **jamais `passed`** : un contrôle qu'on n'a
 *  pas pu faire n'est pas un contrôle réussi, et un dossier dont trois
 *  contrôles sur dix n'ont pas tourné n'est pas prêt à être livré.
 *
 *  ── Sur l'indépendance de l'audit ───────────────────────────────────────
 *  Les contrôles de complétude (adresse, zone, boucle, famille) reconstituent
 *  les faits depuis les sorties brutes, avec le même inventaire que l'Agent 8 :
 *  c'est légitime, il s'agit d'établir ce qui existe. Le contrôle triangulaire,
 *  lui, confronte deux **livrables publiés** — le quantitatif de l'Agent 8 et
 *  les synoptiques de l'Agent 9. Le recalculer des deux côtés reviendrait à
 *  comparer une chose à elle-même.
 * ─────────────────────────────────────────────────────────────────────────
 */

export type ConformityStatus = "passed" | "failed" | "not_executed";

export interface ConformityCheck {
  check_id: string;
  category: string;
  description: string;
  status: ConformityStatus;
  severity: "blocking" | "non_blocking" | null;
  affected_count: number;
  affected_ids: string[];
  /** Renseigné quand le contrôle n'a pas pu tourner. */
  not_executed_reason?: string;
  detail?: string;
}

export interface ConformitySources extends CompositionSources {
  /** `networks.json` de l'Agent 6 — boucles et séquences de parcours. */
  networks: unknown;
  /** `family_mapping.json` de l'Agent 5 — familles Revit autorisées. */
  familyMapping: unknown;
  /** `quantitatives.json` de l'Agent 8 — quantitatif des plans. */
  quantitatives: unknown;
  /** `synoptics.json` de l'Agent 9 — graphes topologiques. */
  synoptics: unknown;
  /** Warnings hérités, par agent. */
  upstreamWarnings: { agent: string; count: number }[];
  /** Export de contrôle Revit, `null` tant que le pont Dynamo n'existe pas. */
  revitExport: unknown | null;
}

export interface TriangularLine {
  equipment_type: string;
  quantity_plans_agent8: number;
  quantity_synoptics_agent9: number;
  match: boolean;
  delta: number;
}

export interface ConformityFindings {
  checks: ConformityCheck[];
  triangular: {
    status: ConformityStatus;
    by_type: TriangularLine[];
    total_delta: number;
    /**
     * Extrémités de synoptique dépourvues de type d'équipement : elles ne se
     * rattachent à aucun quantitatif et restent hors comparaison plutôt que
     * d'être versées dans un compartiment « inconnu » qui ferait un faux écart.
     */
    untyped_endpoints: number;
    /**
     * Le §14 demande trois quantitatifs. Celui de l'analyse de risques n'est
     * pas calculable en l'état : l'Agent 4 ne structure que le détecteur
     * principal de chaque local, les équipements complémentaires restent en
     * prose. Le dire vaut mieux que comparer deux pieds en annonçant trois.
     */
    risk_analysis_leg: { computable: boolean; reason: string };
  };
  summary: {
    total_checks: number;
    passed: number;
    failed_blocking: number;
    failed_non_blocking: number;
    not_executed: number;
    delivery_readiness: "READY" | "NOT_READY";
    delivery_readiness_reason: string;
  };
  trace: string[];
}

const REVIT_EXPORT_MISSING =
  "L'export de contrôle Revit n'a pas été fourni : ce contrôle n'a pas pu être exécuté. " +
  "Il exige l'inventaire réel de la maquette, produit par le script Dynamo aval.";

export function runConformityChecks(sources: ConformitySources): ConformityFindings {
  const trace: string[] = [];
  const { inventory, errors } = buildInventory(sources);

  const addressable = inventory.filter((item) => item.equipment_type !== "extinction_nozzle");
  trace.push(
    `Inventaire d'audit : ${inventory.reduce((t, i) => t + i.quantity, 0)} équipement(s), ` +
      `dont ${addressable.reduce((t, i) => t + i.quantity, 0)} sur réseau adressable.`,
  );

  const checks: ConformityCheck[] = [];

  // ── C-ADDRESS-01 : équipements adressables sans adresse ─────────────────
  const sansAdresse = addressable.filter((item) => item.address === null);
  checks.push(
    build("C-ADDRESS-01", "unaddressed_equipment", "Chaque équipement adressable a une adresse valide", {
      failures: sansAdresse.flatMap((item) =>
        item.equipment_ref ? [item.equipment_ref] : [`${item.space_id} (${item.quantity} × ${item.equipment_type})`],
      ),
      severity: "blocking",
    }),
  );

  // ── C-ZONING-01 : équipements hors zone de détection ────────────────────
  const zonesConnues = new Set(listOf(sources.zones, "zones").map((zone) => String(zone["id"])));
  const horsZone = addressable.filter(
    (item) => item.zone_detection === null || !zonesConnues.has(item.zone_detection),
  );
  checks.push(
    build("C-ZONING-01", "unzoned_equipment", "Chaque équipement adressable appartient à une zone de détection connue", {
      failures: horsZone.flatMap((item) =>
        item.equipment_ref ? [item.equipment_ref] : [`${item.space_id} (${item.equipment_type})`],
      ),
      severity: "blocking",
    }),
  );

  // ── C-WIRING-01 : équipements adressables hors boucle ───────────────────
  const cables = new Set(
    listOf(sources.networks, "networks").flatMap((network) =>
      listOf(network, "loops").flatMap((loop) =>
        listOf(loop, "points_sequence").map((point) => String(point["equipment_ref"])),
      ),
    ),
  );
  const horsBoucle = addressable.filter(
    (item) => item.equipment_ref !== null && !cables.has(item.equipment_ref),
  );
  checks.push(
    build("C-WIRING-01", "unwired_equipment", "Chaque équipement adressable appartient à une boucle de l'Agent 6", {
      failures: horsBoucle.map((item) => item.equipment_ref as string),
      severity: "blocking",
      detail: `${cables.size} équipement(s) câblé(s) déclaré(s) par l'Agent 6`,
    }),
  );

  // ── C-DOUBLONS-01 : adresses en double ──────────────────────────────────
  const vues = new Map<string, number>();
  for (const item of inventory) {
    if (item.address === null) continue;
    vues.set(item.address, (vues.get(item.address) ?? 0) + 1);
  }
  const doublons = [...vues.entries()].filter(([, count]) => count > 1).map(([address]) => address);
  checks.push(
    build("C-DOUBLONS-01", "duplicates", "Aucune adresse en double dans le projet", {
      failures: doublons,
      severity: "blocking",
      detail: `${vues.size} adresse(s) distincte(s)`,
    }),
  );

  // ── C-FAMILIES-01 : familles hors mapping ───────────────────────────────
  // Le fichier enveloppe son mapping ; on accepte les deux formes plutôt que
  // d'imposer laquelle, un audit ne devant pas échouer sur un emballage.
  const mapping =
    asRecord(asRecord(sources.familyMapping)?.["family_mapping"]) ??
    asRecord(sources.familyMapping) ??
    {};
  const autorisees = new Set(
    Object.values(mapping).filter((value): value is string => typeof value === "string"),
  );
  const utilisees = new Map<string, string>();
  for (const spec of listOf(sources.placements, "placement_specifications")) {
    for (const line of listOf(spec, "equipment")) {
      const family = line["revit_family"];
      if (typeof family === "string") utilisees.set(family, String(spec["space_id"] ?? ""));
    }
  }
  const horsMapping = [...utilisees.keys()].filter((family) => !autorisees.has(family));
  checks.push(
    build("C-FAMILIES-01", "incorrect_families", "Les familles Revit utilisées figurent au mapping de l'Agent 5", {
      failures: horsMapping,
      severity: "blocking",
      detail: `${autorisees.size} famille(s) au mapping, ${utilisees.size} utilisée(s)`,
    }),
  );

  // ── C-TRIANGLE-01 : le contrôle central du §14 ──────────────────────────
  const triangular = compareTriangular(sources, trace);
  checks.push({
    check_id: "C-TRIANGLE-01",
    category: "central_control_triangular",
    description:
      "Quantitatif des plans == quantitatif des synoptiques, par type d'équipement (§14 du cahier des charges)",
    status: triangular.status,
    severity: triangular.status === "failed" ? "blocking" : null,
    affected_count: Math.abs(triangular.total_delta),
    affected_ids: triangular.by_type.filter((line) => !line.match).map((line) => line.equipment_type),
    ...(triangular.risk_analysis_leg.computable
      ? {}
      : { detail: triangular.risk_analysis_leg.reason }),
  });

  // ── C-INHERITED-01 : warnings hérités de l'amont ────────────────────────
  const heritees = sources.upstreamWarnings.filter((entry) => entry.count > 0);
  const totalHerite = heritees.reduce((total, entry) => total + entry.count, 0);
  checks.push({
    check_id: "C-INHERITED-01",
    category: "inherited_warnings",
    description: "Points de vigilance hérités des agents amont",
    status: totalHerite === 0 ? "passed" : "failed",
    severity: totalHerite === 0 ? null : "non_blocking",
    affected_count: totalHerite,
    affected_ids: heritees.map((entry) => `${entry.agent} (${entry.count})`),
    detail: "Tranchés par le projeteur à chaque étape ; rappelés ici pour mémoire du signataire",
  });

  // ── Les trois contrôles qui exigent la maquette ─────────────────────────
  checks.push(...modelChecks(sources, trace));

  for (const error of errors) trace.push(`Écart d'inventaire : ${error}`);

  const passed = checks.filter((check) => check.status === "passed").length;
  const bloquants = checks.filter(
    (check) => check.status === "failed" && check.severity === "blocking",
  );
  const nonBloquants = checks.filter(
    (check) => check.status === "failed" && check.severity === "non_blocking",
  );
  const nonExecutes = checks.filter((check) => check.status === "not_executed");

  const raisons = [
    bloquants.length > 0
      ? `${bloquants.length} contrôle(s) bloquant(s) en échec : ${bloquants.map((c) => c.check_id).join(", ")}`
      : null,
    nonExecutes.length > 0
      ? `${nonExecutes.length} contrôle(s) non exécuté(s), faute d'export de contrôle Revit : ` +
        `${nonExecutes.map((c) => c.check_id).join(", ")}`
      : null,
  ].filter((entry): entry is string => entry !== null);

  return {
    checks,
    triangular,
    summary: {
      total_checks: checks.length,
      passed,
      failed_blocking: bloquants.length,
      failed_non_blocking: nonBloquants.length,
      not_executed: nonExecutes.length,
      delivery_readiness: raisons.length === 0 ? "READY" : "NOT_READY",
      delivery_readiness_reason:
        raisons.length === 0
          ? "Tous les contrôles ont été exécutés et sont conformes."
          : `${raisons.join(". ")}. Corrections requises avant livraison au client.`,
    },
    trace,
  };
}

/**
 * Confronte le quantitatif publié par l'Agent 8 au nombre d'extrémités des
 * synoptiques de l'Agent 9, type par type. Ce sont deux livrables produits
 * séparément : c'est ce qui donne sa valeur à la comparaison.
 */
function compareTriangular(
  sources: ConformitySources,
  trace: string[],
): ConformityFindings["triangular"] {
  const plans = new Map<string, number>();
  for (const entry of listOf(sources.quantitatives, "quantitatives")) {
    const byType = asRecord(entry["by_type"]);
    if (!byType) continue;
    for (const [type, count] of Object.entries(byType)) {
      if (typeof count === "number") plans.set(type, (plans.get(type) ?? 0) + count);
    }
  }

  // Un même équipement figure légitimement dans plusieurs synoptiques — une
  // tête d'aspiration est sur la boucle SDI *et* sujet du synoptique
  // d'aspiration. Le §14 demande si l'équipement est représenté, pas combien
  // de fois : on compte donc des équipements distincts, pas des extrémités.
  const vues = new Map<string, string>();
  let sansType = 0;
  for (const synoptic of listOf(sources.synoptics, "synoptics")) {
    for (const node of listOf(asRecord(synoptic["graph"]), "nodes")) {
      if (node["role"] !== "endpoint") continue;
      const type = asRecord(node["attributes"])?.["equipment_type"];
      if (typeof type !== "string") {
        sansType += 1;
        continue;
      }
      const reference = String(node["label"] ?? node["node_id"] ?? "");
      if (reference) vues.set(reference, type);
    }
  }

  const synoptics = new Map<string, number>();
  for (const type of vues.values()) synoptics.set(type, (synoptics.get(type) ?? 0) + 1);

  const types = [...new Set([...plans.keys(), ...synoptics.keys()])].sort();
  const by_type = types.map((type): TriangularLine => {
    const côtéPlans = plans.get(type) ?? 0;
    const côtéSynoptiques = synoptics.get(type) ?? 0;
    return {
      equipment_type: type,
      quantity_plans_agent8: côtéPlans,
      quantity_synoptics_agent9: côtéSynoptiques,
      match: côtéPlans === côtéSynoptiques,
      delta: côtéSynoptiques - côtéPlans,
    };
  });

  const écarts = by_type.filter((line) => !line.match);
  for (const line of écarts) {
    trace.push(
      `Contrôle triangulaire — ${line.equipment_type} : ${line.quantity_plans_agent8} au quantitatif ` +
        `des plans, ${line.quantity_synoptics_agent9} aux synoptiques (écart ${line.delta}).`,
    );
  }
  if (écarts.length === 0) {
    trace.push(`Contrôle triangulaire : ${by_type.length} type(s) comparé(s), aucun écart.`);
  }
  if (sansType > 0) {
    trace.push(
      `Contrôle triangulaire : ${sansType} extrémité(s) de synoptique sans type d'équipement — ` +
        `hors comparaison. Un nœud sans type ne se rattache à aucun quantitatif.`,
    );
  }

  return {
    status: plans.size === 0 && synoptics.size === 0 ? "not_executed" : écarts.length === 0 ? "passed" : "failed",
    by_type,
    total_delta: by_type.reduce((total, line) => total + Math.abs(line.delta), 0),
    untyped_endpoints: sansType,
    risk_analysis_leg: {
      computable: false,
      reason:
        "Le troisième pied du §14 — le quantitatif de l'analyse de risques — n'est pas comparable " +
        "en l'état : l'Agent 4 chiffre le détecteur principal de chaque local, mais laisse les " +
        "équipements complémentaires (déclencheurs, indicateurs d'action) en texte libre. " +
        "La comparaison porte donc sur deux pieds sur trois, et le dit.",
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────
//  Les trois contrôles qui ne se font pas sur les JSON
// ─────────────────────────────────────────────────────────────────────────

/**
 * Ce que le pont pyRevit rend de la maquette réelle. Lu défensivement : il
 * vient d'un processus hors de la plateforme, et un export tronqué doit
 * produire un constat lisible plutôt qu'un contrôle faussement conforme.
 */
interface ModelEquipment {
  element_id: number;
  address: string | null;
  loop: string | null;
  zone_detection: string | null;
  parameters: Record<string, string>;
  label: string;
}

/**
 * Trois contrôles, trois questions distinctes — les confondre reviendrait à
 * n'en faire qu'un :
 *
 *  * `C-PARAMS-01`  — la maquette est-elle **complète** ? Un équipement adressé
 *    doit aussi porter sa boucle et sa zone. Ne regarde que la maquette.
 *  * `C-REVIT-SYNC-01` — la maquette est-elle **conforme au JSON** ? Chaque
 *    point adressé par l'Agent 7 doit exister en base, avec les mêmes valeurs.
 *  * `C-COLLISIONS-01` — la géométrie tient-elle ? Constaté par le script
 *    d'export, qui seul voit les solides.
 *
 * Sans export, les trois ressortent `not_executed`. Jamais `passed` : un
 * contrôle qu'on n'a pas pu faire n'est pas un contrôle réussi.
 */
function modelChecks(sources: ConformitySources, trace: string[]): ConformityCheck[] {
  const dossier = asRecord(sources.revitExport);

  if (dossier === null) {
    return [
      pending("C-PARAMS-01", "parameter_consistency",
        "Chaque équipement porte ses paramètres partagés requis en base Revit"),
      pending("C-REVIT-SYNC-01", "revit_data_sync",
        "Les paramètres écrits en base Revit correspondent aux sorties des agents"),
      pending("C-COLLISIONS-01", "graphical_conflicts",
        "Aucune collision entre équipements SSI et autres lots MEP"),
    ];
  }

  const model = readModelEquipment(dossier);
  trace.push(
    `Export de contrôle : ${model.length} équipement(s) porteurs d'un paramètre partagé, ` +
      `sur ${Number(dossier["scanned_elements"] ?? 0)} élément(s) balayé(s).`,
  );

  return [
    parametersCheck(model),
    syncCheck(sources, model, trace),
    collisionsCheck(dossier),
  ];
}

function readModelEquipment(dossier: Record<string, unknown>): ModelEquipment[] {
  return listOf(dossier, "equipment").map((entry): ModelEquipment => {
    const parameters: Record<string, string> = {};
    const brut = asRecord(entry["parameters"]) ?? {};
    for (const [name, value] of Object.entries(brut)) {
      if (typeof value === "string" && value.trim().length > 0) parameters[name] = value;
    }

    const address = str(entry["address"]);
    return {
      element_id: Number(entry["element_id"] ?? 0),
      address,
      loop: str(entry["loop"]),
      zone_detection: str(entry["zone_detection"]),
      parameters,
      label: address ?? `élément ${String(entry["element_id"] ?? "?")}`,
    };
  });
}

/**
 * Complétude côté maquette. Un équipement adressé sans boucle ni zone est
 * posé mais pas exploitable : il ne se retrouvera ni sur un synoptique, ni
 * dans une nomenclature filtrée par zone.
 */
function parametersCheck(model: ModelEquipment[]): ConformityCheck {
  const incomplets: string[] = [];

  for (const item of model) {
    if (item.address === null) continue;
    const manquants = [
      item.loop === null ? "boucle" : null,
      item.zone_detection === null ? "zone de détection" : null,
    ].filter((entry): entry is string => entry !== null);

    if (manquants.length > 0) incomplets.push(`${item.label} (${manquants.join(", ")})`);
  }

  return build(
    "C-PARAMS-01",
    "parameter_consistency",
    "Chaque équipement porte ses paramètres partagés requis en base Revit",
    {
      failures: incomplets,
      severity: "blocking",
      detail: `${model.length} équipement(s) inventorié(s) dans la maquette`,
    },
  );
}

/**
 * Correspondance maquette ↔ Agent 7.
 *
 * Le rapprochement se fait sur l'**adresse**, et pas sur le repère : aucun
 * paramètre partagé de la chaîne ne porte l'`equipment_ref` jusque dans la
 * maquette. L'adresse, elle, est garantie unique par `addressing.ts` — c'est
 * la seule clé disponible, et elle est solide. Conséquence assumée : un
 * équipement présent en base sans adresse ne peut être rattaché à rien, et
 * ressort en écart plutôt que d'être passé sous silence.
 */
function syncCheck(
  sources: ConformitySources,
  model: ModelEquipment[],
  trace: string[],
): ConformityCheck {
  const parAdresse = new Map<string, ModelEquipment>();
  for (const item of model) {
    if (item.address !== null) parAdresse.set(item.address, item);
  }

  const ecarts: string[] = [];
  let compares = 0;

  for (const loop of listOf(sources.addressing, "addressing")) {
    for (const point of listOf(loop, "points")) {
      const adresse = str(point["address"]);
      if (adresse === null) continue;

      compares += 1;
      const element = parAdresse.get(adresse);
      if (!element) {
        ecarts.push(`${adresse} absente de la maquette`);
        continue;
      }

      const attendus = asRecord(point["shared_parameters"]) ?? {};
      for (const [name, value] of Object.entries(attendus)) {
        if (typeof value !== "string") continue;
        const reel = element.parameters[name];
        if (reel === undefined) {
          ecarts.push(`${adresse} : ${name} non écrit`);
        } else if (reel !== value) {
          ecarts.push(`${adresse} : ${name} = « ${reel} », attendu « ${value} »`);
        }
      }
    }
  }

  // Les adresses en base que le plan ne connaît pas comptent autant que
  // l'inverse : elles signalent une maquette éditée à la main après coup.
  const planifiees = new Set(
    listOf(sources.addressing, "addressing").flatMap((loop) =>
      listOf(loop, "points").flatMap((point) => {
        const adresse = str(point["address"]);
        return adresse === null ? [] : [adresse];
      }),
    ),
  );
  for (const adresse of parAdresse.keys()) {
    if (!planifiees.has(adresse)) ecarts.push(`${adresse} en base, absente du plan d'adressage`);
  }

  trace.push(`Correspondance maquette ↔ Agent 7 : ${compares} point(s) confronté(s).`);

  return build(
    "C-REVIT-SYNC-01",
    "revit_data_sync",
    "Les paramètres écrits en base Revit correspondent aux sorties des agents",
    {
      failures: ecarts,
      severity: "blocking",
      detail: `${compares} point(s) adressé(s) confronté(s) à la maquette`,
    },
  );
}

function collisionsCheck(dossier: Record<string, unknown>): ConformityCheck {
  const collisions = listOf(dossier, "collisions").map((entry) => {
    const a = str(entry["a_label"]) ?? String(entry["a"] ?? "?");
    const b = str(entry["b_label"]) ?? String(entry["b"] ?? "?");
    return `${a} ↔ ${b}`;
  });

  return build(
    "C-COLLISIONS-01",
    "graphical_conflicts",
    "Aucune collision entre équipements SSI et autres lots MEP",
    {
      failures: collisions,
      severity: "blocking",
      // La portée est déclarée par le script d'export, pas supposée ici : ce
      // qui n'a pas été confronté doit rester lisible au signataire.
      detail: str(dossier["collision_scope"]) ?? "Portée du contrôle non déclarée par l'export",
    },
  );
}

function pending(check_id: string, category: string, description: string): ConformityCheck {
  return {
    check_id,
    category,
    description,
    status: "not_executed",
    severity: null,
    affected_count: 0,
    affected_ids: [],
    not_executed_reason: REVIT_EXPORT_MISSING,
  };
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function build(
  check_id: string,
  category: string,
  description: string,
  options: { failures: string[]; severity: "blocking" | "non_blocking"; detail?: string },
): ConformityCheck {
  const failed = options.failures.length > 0;
  return {
    check_id,
    category,
    description,
    status: failed ? "failed" : "passed",
    severity: failed ? options.severity : null,
    affected_count: options.failures.length,
    // Un rapport n'est pas une décharge de données : au-delà, on donne le
    // compte et un échantillon, le détail complet vit dans les sorties amont.
    affected_ids: options.failures.slice(0, 50),
    ...(options.detail ? { detail: options.detail } : {}),
  };
}

function listOf(source: unknown, key: string): Record<string, unknown>[] {
  const record = asRecord(source);
  const list = record?.[key];
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry) => {
    const item = asRecord(entry);
    return item ? [item] : [];
  });
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}
