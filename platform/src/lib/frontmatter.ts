/**
 * Minimal YAML front-matter reader.
 *
 * Agent headers only use flat `key: value` pairs plus inline arrays
 * (`depends_on: [a, b]`), so a full YAML parser would be a dependency we
 * never exercise. Anything richer than that is kept as a raw string.
 */

export interface Frontmatter {
  data: Record<string, string | string[]>;
  body: string;
}

const FENCE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export function parseFrontmatter(source: string): Frontmatter {
  const match = FENCE.exec(source);
  if (!match || match[1] === undefined) return { data: {}, body: source };

  const data: Record<string, string | string[]> = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;

    const separator = line.indexOf(":");
    if (separator === -1) continue;

    const key = line.slice(0, separator).trim();
    const raw = line.slice(separator + 1).trim();
    if (!key) continue;

    data[key] = raw.startsWith("[") && raw.endsWith("]")
      ? parseInlineArray(raw)
      : stripQuotes(raw);
  }

  return { data, body: source.slice(match[0].length) };
}

function parseInlineArray(raw: string): string[] {
  return raw
    .slice(1, -1)
    .split(",")
    .map((item) => stripQuotes(item.trim()))
    .filter((item) => item.length > 0);
}

function stripQuotes(value: string): string {
  const quoted = /^(['"])(.*)\1$/.exec(value);
  return quoted?.[2] ?? value;
}

export function asString(value: string | string[] | undefined, fallback = ""): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.join(", ");
  return fallback;
}

export function asArray(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) return [value.trim()];
  return [];
}
