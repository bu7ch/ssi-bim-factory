/**
 * Lecture d'une réponse d'agent : extraction des blocs JSON, puis affectation
 * aux fichiers que l'agent déclare produire.
 *
 * Module pur, sans accès disque : c'est la partie de l'exécution qui se
 * vérifie sur des réponses réelles rejouées.
 */

/** Extrait les blocs ```json d'une réponse d'agent. */
export function extractJsonBlocks(text: string): unknown[] {
  const blocks: unknown[] = [];
  const pattern = /```json\s*\n([\s\S]*?)```/g;

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (!match[1]) continue;
    try {
      blocks.push(JSON.parse(match[1]));
    } catch {
      // Bloc non parsable : ignoré, la réponse brute reste dans _agent_response.md
    }
  }

  return blocks;
}

/**
 * Affecte les blocs aux fichiers déclarés.
 *
 * L'affectation par rang est un piège : il suffit que le modèle ouvre sa
 * réponse par un bloc d'analyse pour que tout se décale d'un cran, et la
 * plateforme écrit alors le bilan de puissance dans le fichier de
 * dimensionnement AES sans que rien ne proteste.
 *
 * En pratique les agents répondent souvent par un **objet consolidé** dont les
 * clés de premier niveau portent le nom des fichiers attendus, entouré de
 * métadonnées communes (`status`, `warnings`, `qa_report`). On reconnaît ce cas
 * à deux clés déclarées ou plus dans un même bloc — une seule resterait
 * ambigu, `zones.json` contenant légitimement une clé `zones`.
 *
 * Les métadonnées communes sont recopiées dans chaque fichier : c'est
 * `qa_report` qui porte `ready_for_next_agent`, le perdre casserait la lecture
 * de l'état. Une charge utile déjà objet est fusionnée à plat —
 * `power_balance_smsi.json` doit exposer `equipment_inventory` à sa racine,
 * c'est ce que lit le script de calcul ; un tableau est replacé sous sa clé,
 * comme le fait `zones.json`.
 */
export function routeBlocks(outputFiles: string[], blocks: unknown[]): Record<string, unknown> {
  const stems = outputFiles.map((name) => [stemOf(name), name] as const);
  const declaredStems = new Set(stems.map(([stem]) => stem));

  const files: Record<string, unknown> = {};
  const taken = new Set<string>();

  const hitsOf = (block: unknown): (readonly [string, string])[] => {
    const record = asRecord(block);
    return record ? stems.filter(([stem]) => stem in record) : [];
  };

  /** Recompose le contenu canonique d'un fichier à partir du bloc consolidé. */
  const place = (record: Record<string, unknown>, stem: string, name: string): void => {
    const shared = Object.fromEntries(
      Object.entries(record).filter(([key]) => !declaredStems.has(key)),
    );
    const payload = asRecord(record[stem]);
    files[name] = payload ? { ...payload, ...shared } : { [stem]: record[stem], ...shared };
    taken.add(name);
  };

  // Passe 1 — blocs consolidés : plusieurs fichiers déclarés dans un seul bloc.
  // Ils sont traités en premier pour qu'un bloc partiel ne leur vole pas un nom.
  const rest: unknown[] = [];
  for (const block of blocks) {
    const record = asRecord(block);
    const hits = hitsOf(block);
    if (!record || hits.length < 2) {
      rest.push(block);
      continue;
    }
    for (const [stem, name] of hits) place(record, stem, name);
  }

  // Passe 2 — un bloc qui ne nomme qu'un fichier déclaré va dans celui-là.
  // C'est le cas des agents à sous-étapes : la phase A de l'Agent 6 ne produit
  // que `topology_scenarios`, et son rang dans la réponse ne dit rien.
  const unrouted: unknown[] = [];
  for (const block of rest) {
    const record = asRecord(block);
    const hits = hitsOf(block);
    const target = hits[0];
    if (!record || hits.length !== 1 || !target || taken.has(target[1])) {
      unrouted.push(block);
      continue;
    }
    place(record, target[0], target[1]);
  }

  // Passe 3 — repli par rang, mais seulement si aucun nom n'a été reconnu.
  // Compléter un routage par nom avec un routage par rang reviendrait à
  // remplir les fichiers restants avec ce qui traîne : la phase A de l'Agent 6
  // écrirait `networks.json`, qui est le livrable de la phase B, et la voie
  // paraîtrait complète. Sans signal, ces blocs sont conservés à part.
  const free = taken.size === 0 ? outputFiles : [];
  unrouted.forEach((block, index) => {
    files[free[index] ?? `output_${index + 1}.json`] = block;
  });

  return files;
}

/** « aspire_exports/bilan.json » → « bilan ». */
function stemOf(name: string): string {
  const base = name.slice(name.lastIndexOf("/") + 1);
  const dot = base.lastIndexOf(".");
  return dot === -1 ? base : base.slice(0, dot);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
