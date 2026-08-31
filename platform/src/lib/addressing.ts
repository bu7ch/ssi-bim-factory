/**
 * Script d'attribution aval de l'Agent 7 — simulateur.
 *
 * ─────────────────────────────────────────────────────────────────────────
 *  POURQUOI CE FICHIER EXISTE
 *
 *  L'Agent 7 n'attribue pas les adresses. Adresser, c'est incrémenter un
 *  compteur en sautant des plages réservées, sur des centaines de points, sans
 *  jamais produire deux fois la même valeur — un LLM le fait presque toujours
 *  bien, et « presque » ne convient pas à un livrable signé. Un doublon
 *  d'adresse ne se voit pas à la lecture ; il se découvre à la mise en service,
 *  quand deux détecteurs répondent au même appel.
 *
 *  C'est le même partage que pour l'Agent 10 et son `calculator.ts` : l'agent
 *  interprète, le script exécute.
 *
 *    - L'agent lit les règles constructeur, écrites en prose par le projeteur,
 *      et les traduit en paramètres exécutables : format, limites, plages
 *      réservées, cadence, types non adressables. C'est de l'interprétation, et
 *      elle reste à sa charge — personne d'autre ne sait lire « les têtes
 *      d'aspiration comptent pour un point ».
 *    - Le script attribue, contrôle l'unicité, les limites et le format, et
 *      rend une trace.
 *
 *  Aucune intelligence métier ici, aucune valeur par défaut : une règle
 *  manquante devient une erreur explicite. Le script n'invente pas un format
 *  d'adresse, ne déduit pas un numéro de boucle depuis un identifiant textuel,
 *  et ne décide pas qu'un équipement est adressable.
 * ─────────────────────────────────────────────────────────────────────────
 */

export const PENDING = "computed_by_downstream_script";

/**
 * Garde-fou de bouclage : au-delà, on considère que les plages réservées
 * couvrent tout l'espace d'adressage utile plutôt que de chercher indéfiniment
 * un numéro libre.
 */
const MAX_POINT_NUMBER = 100_000;

export interface ReservedRange {
  /** `all` ou l'identifiant d'une boucle précise. */
  loop: string;
  from: number;
  to: number;
  reason?: string;
}

export interface AddressingRules {
  /** Format constructeur, ex. `L{loop:02d}-{point:03d}`. Aucun défaut. */
  address_format: string;
  max_points_per_loop: number | null;
  reserved_ranges: ReservedRange[];
  increment: number;
  /** Types que le constructeur ne rend pas adressables (buses d'extinction…). */
  non_addressable_types: string[];
}

export interface PlannedPoint {
  sequence: number;
  equipment_ref: string;
  space_id?: string;
  equipment_type: string;
}

export interface PlannedLoop {
  loop_id: string;
  /** Numéro utilisé par le format d'adresse. Fourni par l'agent, jamais déduit. */
  loop_number: number | null;
  network?: string;
  bus?: string;
  line?: string;
  points: PlannedPoint[];
}

export interface AddressingPlan {
  rules: AddressingRules;
  loops: PlannedLoop[];
}

export interface AssignedPoint {
  sequence: number;
  equipment_ref: string;
  equipment_type: string;
  point_number: number | null;
  address: string | null;
  /** Renseigné quand aucune adresse n'est attribuée, jamais autrement. */
  not_addressed_reason?: string;
}

export interface LoopResult {
  loop_id: string;
  addressed: number;
  not_addressable: number;
  first_address: string | null;
  last_address: string | null;
  next_available_address: string | null;
  points: AssignedPoint[];
}

export interface AddressingResults {
  loops: LoopResult[];
  total_addressed: number;
  total_not_addressable: number;
  duplicate_addresses: string[];
  /** Trace des décisions, pas des évidences — voir le commentaire de `runAddressing`. */
  trace: string[];
  validation: { check: string; passed: boolean; detail: string }[];
  errors: string[];
}

/**
 * Attribue les adresses boucle par boucle, dans l'ordre de parcours fixé par
 * l'Agent 6.
 *
 * La trace ne reprend pas chaque point : la correspondance point → adresse est
 * déjà dans `addressing.json`, la répéter ici la rendrait illisible sur un
 * projet réel. Elle enregistre ce qui ne se lit pas ailleurs — la règle
 * appliquée à chaque boucle, chaque saut de plage réservée, chaque équipement
 * écarté, chaque limite atteinte.
 */
export function runAddressing(plan: AddressingPlan): AddressingResults {
  const errors: string[] = [];
  const trace: string[] = [];

  const format = plan.rules.address_format;
  if (!format) {
    errors.push(
      "Format d'adresse absent des règles constructeur : aucune adresse n'est attribuée. " +
        "Le script n'applique aucun format par défaut.",
    );
  }

  const increment = plan.rules.increment > 0 ? plan.rules.increment : 1;
  if (plan.rules.increment !== increment) {
    errors.push(
      `Cadence d'incrémentation invalide (${plan.rules.increment}) : une cadence doit être un ` +
        `entier positif. Aucune valeur substitut n'est appliquée à l'attribution.`,
    );
  }

  if (plan.loops.length === 0) {
    errors.push("Aucune boucle dans le plan d'adressage : rien à attribuer.");
  }

  const seen = new Map<string, string>();
  const duplicates: string[] = [];
  const loops: LoopResult[] = [];

  for (const loop of plan.loops) {
    const reserved = reservedNumbers(plan.rules.reserved_ranges, loop.loop_id);
    const limit = plan.rules.max_points_per_loop;

    if (loop.loop_number === null) {
      errors.push(
        `${loop.loop_id} : numéro de boucle absent du plan. Le script ne le déduit pas de ` +
          `l'identifiant — c'est à l'agent de le déclarer.`,
      );
    }

    trace.push(
      `${loop.loop_id} : ${loop.points.length} point(s) à traiter, cadence ${increment}` +
        (limit === null ? ", aucune limite déclarée" : `, limite ${limit} points`) +
        (reserved.size > 0 ? `, ${reserved.size} numéro(s) réservé(s)` : ""),
    );

    const points: AssignedPoint[] = [];
    let next = 1;
    let addressed = 0;
    let notAddressable = 0;
    let first: string | null = null;
    let last: string | null = null;

    for (const point of [...loop.points].sort((a, b) => a.sequence - b.sequence)) {
      if (plan.rules.non_addressable_types.includes(point.equipment_type)) {
        notAddressable += 1;
        points.push({
          sequence: point.sequence,
          equipment_ref: point.equipment_ref,
          equipment_type: point.equipment_type,
          point_number: null,
          address: null,
          not_addressed_reason: `Type non adressable selon les règles constructeur (${point.equipment_type}).`,
        });
        continue;
      }

      const skipped: number[] = [];
      while (reserved.has(next) && next <= MAX_POINT_NUMBER) {
        skipped.push(next);
        next += 1;
      }
      if (skipped.length > 0) {
        trace.push(
          `${loop.loop_id} : numéros ${skipped[0]}–${skipped[skipped.length - 1]} sautés (plage réservée).`,
        );
      }

      if (next > MAX_POINT_NUMBER) {
        errors.push(
          `${loop.loop_id} : aucun numéro libre trouvé sous ${MAX_POINT_NUMBER}. ` +
            `Les plages réservées couvrent-elles tout l'espace d'adressage ?`,
        );
        break;
      }

      if (limit !== null && next > limit) {
        points.push({
          sequence: point.sequence,
          equipment_ref: point.equipment_ref,
          equipment_type: point.equipment_type,
          point_number: null,
          address: null,
          not_addressed_reason: `Limite constructeur de ${limit} points par boucle atteinte.`,
        });
        continue;
      }

      const address = format
        ? render(format, {
            loop: loop.loop_number ?? "",
            point: next,
            bus: loop.bus ?? "",
            line: loop.line ?? "",
          })
        : null;

      if (address !== null) {
        const owner = seen.get(address);
        if (owner) {
          duplicates.push(address);
          errors.push(
            `Adresse ${address} attribuée deux fois : ${owner} puis ${point.equipment_ref}. ` +
              `Vérifiez les numéros de boucle déclarés dans le plan.`,
          );
        } else {
          seen.set(address, point.equipment_ref);
        }

        addressed += 1;
        first ??= address;
        last = address;
      }

      points.push({
        sequence: point.sequence,
        equipment_ref: point.equipment_ref,
        equipment_type: point.equipment_type,
        point_number: next,
        address,
      });

      next += increment;
    }

    const overflow = points.filter((point) =>
      point.not_addressed_reason?.startsWith("Limite constructeur"),
    ).length;
    if (overflow > 0) {
      errors.push(
        `${loop.loop_id} : ${overflow} équipement(s) sans adresse, limite de ${limit} points ` +
          `atteinte. La topologie est à revoir avec l'Agent 6 — le script ne redécoupe pas une boucle.`,
      );
    }
    if (notAddressable > 0) {
      trace.push(`${loop.loop_id} : ${notAddressable} équipement(s) écarté(s), type non adressable.`);
    }

    while (reserved.has(next) && next <= MAX_POINT_NUMBER) next += 1;
    const nextAvailable =
      format && (limit === null || next <= limit)
        ? render(format, {
            loop: loop.loop_number ?? "",
            point: next,
            bus: loop.bus ?? "",
            line: loop.line ?? "",
          })
        : null;

    trace.push(
      `${loop.loop_id} : ${addressed} adresse(s) attribuée(s)` +
        (first && last ? `, de ${first} à ${last}` : "") +
        (nextAvailable ? `, prochaine libre ${nextAvailable}` : ", aucune adresse libre restante"),
    );

    loops.push({
      loop_id: loop.loop_id,
      addressed,
      not_addressable: notAddressable,
      first_address: first,
      last_address: last,
      next_available_address: nextAvailable,
      points,
    });
  }

  const totalAddressed = loops.reduce((total, loop) => total + loop.addressed, 0);
  const totalNotAddressable = loops.reduce((total, loop) => total + loop.not_addressable, 0);
  const expected = plan.loops.reduce((total, loop) => total + loop.points.length, 0);

  const allAddresses = loops.flatMap((loop) =>
    loop.points.flatMap((point) => (point.address === null ? [] : [point.address])),
  );

  return {
    loops,
    total_addressed: totalAddressed,
    total_not_addressable: totalNotAddressable,
    duplicate_addresses: [...new Set(duplicates)],
    trace,
    validation: [
      {
        check: "all_addressable_points_addressed",
        passed: totalAddressed + totalNotAddressable === expected,
        detail:
          `${totalAddressed} adressé(s) + ${totalNotAddressable} non adressable(s) ` +
          `sur ${expected} point(s) du plan`,
      },
      {
        check: "addresses_unique_globally",
        passed: duplicates.length === 0,
        detail:
          duplicates.length === 0
            ? `${allAddresses.length} adresse(s), aucun doublon`
            : `Doublons : ${[...new Set(duplicates)].join(", ")}`,
      },
      {
        check: "reserved_ranges_respected",
        passed: loops.every((loop) =>
          loop.points.every(
            (point) =>
              point.point_number === null ||
              !reservedNumbers(plan.rules.reserved_ranges, loop.loop_id).has(point.point_number),
          ),
        ),
        detail: `${plan.rules.reserved_ranges.length} plage(s) réservée(s) déclarée(s)`,
      },
      {
        check: "loops_within_limits",
        passed: loops.every((loop) =>
          loop.points.every((point) => !point.not_addressed_reason?.startsWith("Limite")),
        ),
        detail:
          plan.rules.max_points_per_loop === null
            ? "Aucune limite déclarée par le constructeur"
            : `Limite de ${plan.rules.max_points_per_loop} points par boucle`,
      },
      {
        check: "address_format_resolved",
        passed: allAddresses.every((address) => !/[{}]/.test(address)),
        detail: `Format appliqué : ${format || "aucun"}`,
      },
    ],
    errors,
  };
}

/**
 * Rend un format constructeur du type `L{loop:02d}-{point:03d}`.
 *
 * Un champ inconnu est laissé tel quel plutôt que remplacé par du vide : les
 * accolades survivantes font échouer le contrôle `address_format_resolved`,
 * et l'erreur se voit au lieu de produire une adresse tronquée plausible.
 */
function render(format: string, values: Record<string, number | string>): string {
  return format.replace(/\{(\w+)(?::0(\d+)d)?\}/g, (whole, name: string, width?: string) => {
    const value = values[name];
    if (value === undefined || value === "") return whole;
    return width ? String(value).padStart(Number(width), "0") : String(value);
  });
}

function reservedNumbers(ranges: ReservedRange[], loopId: string): Set<number> {
  const numbers = new Set<number>();
  for (const range of ranges) {
    if (range.loop !== "all" && range.loop !== loopId) continue;
    for (let value = range.from; value <= Math.min(range.to, MAX_POINT_NUMBER); value += 1) {
      numbers.add(value);
    }
  }
  return numbers;
}

/**
 * Extrait le plan d'adressage de la sortie passe 1 de l'Agent 7. Retourne
 * `null` si le JSON ne porte pas les champs attendus — le script ne devine rien.
 */
export function extractPlan(passOne: unknown): AddressingPlan | null {
  const root = asRecord(passOne);
  const rules = asRecord(root?.["constructor_rules_understood"]);
  const addressing = root?.["addressing"];
  if (!rules || !Array.isArray(addressing)) return null;

  return {
    rules: {
      address_format: typeof rules["address_format"] === "string" ? rules["address_format"] : "",
      max_points_per_loop:
        typeof rules["max_points_per_loop"] === "number" ? rules["max_points_per_loop"] : null,
      reserved_ranges: Array.isArray(rules["reserved_ranges"])
        ? rules["reserved_ranges"].flatMap((entry): ReservedRange[] => {
            const range = asRecord(entry);
            const from = numeric(range?.["from"]);
            const to = numeric(range?.["to"]);
            return range && from > 0 && to >= from
              ? [
                  {
                    loop: String(range["loop"] ?? "all"),
                    from,
                    to,
                    ...(typeof range["reason"] === "string" ? { reason: range["reason"] } : {}),
                  },
                ]
              : [];
          })
        : [],
      increment: numeric(rules["increment"], 1),
      non_addressable_types: Array.isArray(rules["non_addressable_types"])
        ? rules["non_addressable_types"].filter((value): value is string => typeof value === "string")
        : [],
    },
    loops: addressing.flatMap((entry): PlannedLoop[] => {
      const loop = asRecord(entry);
      if (!loop || typeof loop["loop_id"] !== "string") return [];
      const points = Array.isArray(loop["points"]) ? loop["points"] : [];

      return [
        {
          loop_id: loop["loop_id"],
          loop_number: typeof loop["loop_number"] === "number" ? loop["loop_number"] : null,
          ...(typeof loop["network"] === "string" ? { network: loop["network"] } : {}),
          ...(loop["bus"] !== undefined ? { bus: String(loop["bus"]) } : {}),
          ...(loop["line"] !== undefined ? { line: String(loop["line"]) } : {}),
          points: points.flatMap((item, index): PlannedPoint[] => {
            const point = asRecord(item);
            if (!point || typeof point["equipment_ref"] !== "string") return [];
            return [
              {
                sequence: numeric(point["sequence"], index + 1),
                equipment_ref: point["equipment_ref"],
                ...(typeof point["space_id"] === "string" ? { space_id: point["space_id"] } : {}),
                equipment_type: String(point["equipment_type"] ?? "inconnu"),
              },
            ];
          }),
        },
      ];
    }),
  };
}

/**
 * Passe 2 : réinjecte les adresses dans la sortie passe 1, en remplaçant chaque
 * marqueur `computed_by_downstream_script`. La structure produite par l'agent
 * est conservée telle quelle — y compris les paramètres partagés, dont seul le
 * marqueur est substitué : le script ne décide pas quels paramètres existent,
 * c'est une affaire de convention de projet.
 */
export function injectAddresses(passOne: unknown, results: AddressingResults): unknown {
  const output = structuredClone(passOne) as Record<string, unknown>;
  const addressing = output["addressing"];

  if (Array.isArray(addressing)) {
    for (const entry of addressing) {
      const loop = asRecord(entry);
      if (!loop) continue;

      const computed = results.loops.find((candidate) => candidate.loop_id === loop["loop_id"]);
      if (!computed) continue;

      loop["total_points_addressed"] = computed.addressed;
      loop["not_addressable_count"] = computed.not_addressable;
      loop["next_available_address"] = computed.next_available_address;

      const points = Array.isArray(loop["points"]) ? loop["points"] : [];
      for (const item of points) {
        const point = asRecord(item);
        if (!point) continue;

        const assigned = computed.points.find(
          (candidate) => candidate.equipment_ref === point["equipment_ref"],
        );
        if (!assigned) continue;

        point["address"] = assigned.address;
        if (assigned.not_addressed_reason) {
          point["not_addressed_reason"] = assigned.not_addressed_reason;
        }

        const shared = asRecord(point["shared_parameters"]);
        if (shared) {
          for (const [name, value] of Object.entries(shared)) {
            if (value === PENDING) shared[name] = assigned.address;
          }
        }
      }
    }
  }

  const report = asRecord(output["qa_report"]) ?? {};
  output["qa_report"] = {
    ...report,
    total_equipment_addressed: results.total_addressed,
    total_loops_processed: results.loops.length,
    unaddressed_equipment_count: results.loops.reduce(
      (total, loop) =>
        total +
        loop.points.filter(
          (point) => point.address === null && point.not_addressed_reason?.startsWith("Limite"),
        ).length,
      0,
    ),
    not_addressable_equipment_count: results.total_not_addressable,
    duplicate_addresses_detected: results.duplicate_addresses.length,
    loops_within_limits: results.validation.find((check) => check.check === "loops_within_limits")
      ?.passed ?? false,
    computed_by: "script d'attribution aval (platform/src/lib/addressing.ts)",
    computed_at: new Date().toISOString(),
    ready_for_next_agent: results.errors.length === 0,
  };

  output["downstream_script_results"] = {
    trace: results.trace,
    validation: results.validation,
    errors: results.errors,
  };

  return output;
}

function numeric(value: unknown, fallback = 0): number {
  return typeof value === "number" && !Number.isNaN(value) ? value : fallback;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}
