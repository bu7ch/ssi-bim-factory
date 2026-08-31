/**
 * Comparaison de deux sorties d'agent.
 *
 * Deux lectures, parce qu'un projeteur a deux questions différentes :
 *
 *   - `diffJson` répond à « qu'est-ce qui a changé dans le métier ? ». Les
 *     tableaux sont appariés par identifiant (`id`, `loop_id`, `device_id`…)
 *     et non par position : insérer une ZD en tête de liste ne doit pas
 *     signaler douze zones modifiées, mais une zone ajoutée.
 *   - `diffLines` répond à « montre-moi le texte » pour les notes markdown et
 *     pour les fichiers dont le JSON n'est pas exploitable.
 *
 * Aucune dépendance : le module est pur, sans accès disque.
 */

export type ChangeKind = "added" | "removed" | "changed";

export interface JsonChange {
  /** Chemin lisible : `zones[ZD-DT01-00-003].label`. */
  path: string;
  kind: ChangeKind;
  before: string | null;
  after: string | null;
}

/** Bilan par collection : « zones — 16 entrées, 1 ajoutée, 2 modifiées ». */
export interface CollectionSummary {
  collection: string;
  total: number;
  added: number;
  removed: number;
  changed: number;
}

export interface JsonDiff {
  changes: JsonChange[];
  collections: CollectionSummary[];
  /** Nombre de changements au-delà de la limite d'affichage. */
  omitted: number;
}

/** Clés d'identité, par ordre de préférence. */
const IDENTITY_KEYS = ["id", "ref", "reference", "code", "room_number", "room_name", "name", "label"];

const MAX_CHANGES = 300;

export function diffJson(before: unknown, after: unknown): JsonDiff {
  const changes: JsonChange[] = [];
  const collections: CollectionSummary[] = [];
  let overflow = 0;

  const push = (change: JsonChange): void => {
    if (changes.length < MAX_CHANGES) changes.push(change);
    else overflow += 1;
  };

  walk(before, after, "", push, collections);

  return { changes, collections, omitted: overflow };
}

function walk(
  before: unknown,
  after: unknown,
  path: string,
  push: (change: JsonChange) => void,
  collections: CollectionSummary[],
): void {
  if (equal(before, after)) return;

  if (isArray(before) && isArray(after)) {
    walkArray(before, after, path, push, collections);
    return;
  }

  if (isRecord(before) && isRecord(after)) {
    for (const key of union(Object.keys(before), Object.keys(after))) {
      const child = path ? `${path}.${key}` : key;
      if (!(key in after)) push({ path: child, kind: "removed", before: preview(before[key]), after: null });
      else if (!(key in before)) push({ path: child, kind: "added", before: null, after: preview(after[key]) });
      else walk(before[key], after[key], child, push, collections);
    }
    return;
  }

  push({ path: path || "(racine)", kind: "changed", before: preview(before), after: preview(after) });
}

function walkArray(
  before: unknown[],
  after: unknown[],
  path: string,
  push: (change: JsonChange) => void,
  collections: CollectionSummary[],
): void {
  const key = identityKey(before, after);

  // Sans clé d'identité — un tableau de chaînes, ou des objets sans champ
  // identifiant — la position est la seule identité disponible.
  if (!key) {
    walkByIndex(before, after, path, push, collections);
    return;
  }

  const summary: CollectionSummary = {
    collection: path || "(racine)",
    total: after.length,
    added: 0,
    removed: 0,
    changed: 0,
  };

  const beforeById = indexBy(before, key);
  const afterById = indexBy(after, key);

  for (const [id, entry] of beforeById) {
    if (afterById.has(id)) continue;
    summary.removed += 1;
    push({ path: `${path}[${id}]`, kind: "removed", before: preview(entry), after: null });
  }

  for (const [id, entry] of afterById) {
    const previous = beforeById.get(id);
    if (previous === undefined) {
      summary.added += 1;
      push({ path: `${path}[${id}]`, kind: "added", before: null, after: preview(entry) });
      continue;
    }
    if (equal(previous, entry)) continue;

    summary.changed += 1;
    walk(previous, entry, `${path}[${id}]`, push, collections);
  }

  if (summary.added || summary.removed || summary.changed) collections.push(summary);
}

function walkByIndex(
  before: unknown[],
  after: unknown[],
  path: string,
  push: (change: JsonChange) => void,
  collections: CollectionSummary[],
): void {
  const length = Math.max(before.length, after.length);
  for (let index = 0; index < length; index += 1) {
    const child = `${path}[${index}]`;
    if (index >= after.length) {
      push({ path: child, kind: "removed", before: preview(before[index]), after: null });
    } else if (index >= before.length) {
      push({ path: child, kind: "added", before: null, after: preview(after[index]) });
    } else {
      // Descendre plutôt que signaler l'élément entier : sur un objet, le
      // champ qui a bougé est plus utile que l'objet qui le contient.
      walk(before[index], after[index], child, push, collections);
    }
  }
}

/**
 * Clé d'identité commune aux deux versions d'un tableau. Exigée sur *toutes*
 * les entrées : une clé présente à moitié apparierait mal, ce qui est pire
 * qu'un appariement par position assumé.
 */
function identityKey(before: unknown[], after: unknown[]): string | null {
  const entries = [...before, ...after];
  if (entries.length === 0 || !entries.every(isRecord)) return null;

  const records = entries as Record<string, unknown>[];
  const candidates = [
    ...IDENTITY_KEYS,
    ...Object.keys(records[0] ?? {}).filter((key) => key.endsWith("_id")),
  ];

  for (const key of candidates) {
    if (records.every((record) => typeof record[key] === "string" && record[key] !== "")) {
      if (unique(records.map((record) => String(record[key])), before.length, after.length)) return key;
    }
  }

  return null;
}

/** Une clé n'identifie que si elle ne collisionne dans aucune des deux versions. */
function unique(values: string[], beforeLength: number, afterLength: number): boolean {
  const beforeValues = values.slice(0, beforeLength);
  const afterValues = values.slice(beforeLength, beforeLength + afterLength);
  return (
    new Set(beforeValues).size === beforeValues.length && new Set(afterValues).size === afterValues.length
  );
}

function indexBy(entries: unknown[], key: string): Map<string, unknown> {
  const map = new Map<string, unknown>();
  for (const entry of entries) {
    if (isRecord(entry)) map.set(String(entry[key]), entry);
  }
  return map;
}

// ── Diff textuel ─────────────────────────────────────────────────────────

export interface DiffLine {
  kind: "context" | "added" | "removed";
  text: string;
}

export interface Hunk {
  /** « lignes 42 à 58 ». */
  header: string;
  lines: DiffLine[];
}

/** Au-delà, l'algorithme quadratique coûte plus qu'il ne rend service. */
const MAX_LINES = 4000;

export function diffLines(before: string, after: string, context = 2): Hunk[] {
  const source = before.split("\n");
  const target = after.split("\n");

  if (source.length > MAX_LINES || target.length > MAX_LINES) {
    return [
      {
        header: "fichier trop volumineux pour un diff ligne à ligne",
        lines: [
          { kind: "removed", text: `${source.length} lignes avant` },
          { kind: "added", text: `${target.length} lignes après` },
        ],
      },
    ];
  }

  const script = lcsScript(source, target);
  return groupIntoHunks(script, context);
}

interface ScriptLine extends DiffLine {
  index: number;
}

function lcsScript(source: string[], target: string[]): ScriptLine[] {
  const rows = source.length;
  const columns = target.length;

  // lengths[i][j] = longueur de la plus longue sous-séquence commune des
  // suffixes source[i..] et target[j..].
  const lengths: number[][] = Array.from({ length: rows + 1 }, () => new Array<number>(columns + 1).fill(0));

  for (let i = rows - 1; i >= 0; i -= 1) {
    for (let j = columns - 1; j >= 0; j -= 1) {
      const row = lengths[i];
      const next = lengths[i + 1];
      if (!row || !next) continue;
      row[j] = source[i] === target[j] ? (next[j + 1] ?? 0) + 1 : Math.max(next[j] ?? 0, row[j + 1] ?? 0);
    }
  }

  const script: ScriptLine[] = [];
  let i = 0;
  let j = 0;

  while (i < rows && j < columns) {
    if (source[i] === target[j]) {
      script.push({ kind: "context", text: source[i] ?? "", index: j });
      i += 1;
      j += 1;
    } else if ((lengths[i + 1]?.[j] ?? 0) >= (lengths[i]?.[j + 1] ?? 0)) {
      script.push({ kind: "removed", text: source[i] ?? "", index: j });
      i += 1;
    } else {
      script.push({ kind: "added", text: target[j] ?? "", index: j });
      j += 1;
    }
  }

  while (i < rows) script.push({ kind: "removed", text: source[i++] ?? "", index: j });
  while (j < columns) script.push({ kind: "added", text: target[j] ?? "", index: j++ });

  return script;
}

/** Ne garde que les zones modifiées, avec quelques lignes de contexte. */
function groupIntoHunks(script: ScriptLine[], context: number): Hunk[] {
  const keep = new Set<number>();
  script.forEach((line, position) => {
    if (line.kind === "context") return;
    for (let offset = -context; offset <= context; offset += 1) {
      const neighbour = position + offset;
      if (neighbour >= 0 && neighbour < script.length) keep.add(neighbour);
    }
  });

  const hunks: Hunk[] = [];
  let current: ScriptLine[] = [];

  const flush = (): void => {
    if (current.length === 0) return;
    const first = current[0];
    const last = current[current.length - 1];
    hunks.push({
      header:
        first && last && first.index !== last.index
          ? `lignes ${first.index + 1} à ${last.index + 1}`
          : `ligne ${(first?.index ?? 0) + 1}`,
      lines: current.map(({ kind, text }) => ({ kind, text })),
    });
    current = [];
  };

  script.forEach((line, position) => {
    if (keep.has(position)) current.push(line);
    else flush();
  });
  flush();

  return hunks;
}

// ── Utilitaires ──────────────────────────────────────────────────────────

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function union(a: string[], b: string[]): string[] {
  return [...new Set([...a, ...b])];
}

function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (a === null || b === null) return false;
  if (typeof a !== "object") return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Aperçu court d'une valeur, pour tenir sur une ligne du tableau de diff. */
function preview(value: unknown, max = 120): string {
  if (value === undefined) return "—";
  if (typeof value === "string") return value.length > max ? `${value.slice(0, max)}…` : value;

  const text = JSON.stringify(value);
  if (text === undefined) return String(value);
  return text.length > max ? `${text.slice(0, max)}…` : text;
}
