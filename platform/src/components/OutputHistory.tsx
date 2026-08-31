import Link from "next/link";

import type { Comparison, FileComparison } from "@/lib/history";
import type { ChangeKind, DiffLine } from "@/lib/diff";
import type { VersionEntry } from "@/lib/versions";
import { formatDateTime } from "@/lib/workflow";

/**
 * Historique des exécutions d'un agent et écart entre deux versions.
 *
 * Ce que le projeteur vient chercher n'est pas « le fichier a changé » mais
 * « quelles zones ont bougé, et combien ». Le bilan par collection passe donc
 * avant le détail, et le détail est adressé par identifiant métier.
 *
 * La sélection passe par l'URL (`?v=3`) : pas d'état client à synchroniser,
 * et un écart se transmet par copier-coller du lien.
 */

const KIND_LABELS: Record<ChangeKind, string> = {
  added: "ajouté",
  removed: "supprimé",
  changed: "modifié",
};

const KIND_LAMPS: Record<ChangeKind, string> = {
  added: "text-veille",
  removed: "text-alarme",
  changed: "text-derangement",
};

export function OutputHistory({
  slug,
  versions,
  comparison,
}: {
  slug: string;
  versions: VersionEntry[];
  comparison: Comparison | null;
}) {
  if (versions.length === 0) return null;

  // Plusieurs versions ont pu être validées tour à tour : celle qui compte est
  // la dernière, pas la première rencontrée.
  const validated = [...versions].reverse().find((entry) => entry.validated_at !== null);

  return (
    <section className="plaque p-5" id="historique">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <h2 className="gravure text-sm">Historique des exécutions</h2>
        <p className="faible text-xs">
          {versions.length} exécution{versions.length > 1 ? "s" : ""} archivée
          {versions.length > 1 ? "s" : ""}
          {validated ? ` · la v${validated.version} est celle que vous avez validée` : null}
        </p>
      </div>

      <ol className="mt-4 flex flex-wrap gap-2">
        {versions.map((entry) => (
          <li key={entry.version}>
            <Version
              slug={slug}
              entry={entry}
              selected={comparison?.to.version === entry.version}
              validated={validated?.version === entry.version}
            />
          </li>
        ))}
      </ol>

      {comparison ? <Ecart comparison={comparison} /> : null}
    </section>
  );
}

function Version({
  slug,
  entry,
  selected,
  validated,
}: {
  slug: string;
  entry: VersionEntry;
  selected: boolean;
  /** Version sur laquelle porte la validation en cours. */
  validated: boolean;
}) {
  return (
    <Link
      href={`/agents/${slug}?v=${entry.version}#historique`}
      aria-current={selected ? "true" : undefined}
      title={`${formatDateTime(entry.at)} — ${entry.detail}`}
      className={`arete flex items-center gap-2 border px-3 py-2 transition-colors ${
        selected ? "bg-essai text-white" : "hover:bg-tole-200/50 dark:hover:bg-tole-900"
      }`}
    >
      <span className="gravure text-[0.6875rem]">v{entry.version}</span>
      {validated ? (
        <span aria-hidden className={`voyant ${selected ? "text-white" : "text-veille"}`} />
      ) : null}
      {entry.step ? (
        <span className={`font-mono text-[0.625rem] ${selected ? "" : "faible"}`}>{entry.step}</span>
      ) : null}
    </Link>
  );
}

function Ecart({ comparison }: { comparison: Comparison }) {
  const { from, to, files, unchanged } = comparison;

  return (
    <div className="arete mt-5 border-t pt-5">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className="gravure text-xs">
          {from ? `Écart v${from.version} → v${to.version}` : `Version v${to.version} — première exécution`}
        </h3>
        <p className="faible font-mono text-[0.6875rem]">
          {formatDateTime(to.at)} · {to.source === "demo" ? "démonstration" : "réel"} · {to.by}
        </p>
      </div>

      {to.detail ? <p className="faible mt-1.5 text-xs">{to.detail}</p> : null}

      {!from ? (
        <p className="faible mt-4 text-sm">
          Rien à comparer : c&apos;est la première production de cet agent. Les écarts
          apparaîtront à partir de la deuxième exécution.
        </p>
      ) : files.length === 0 ? (
        <p className="faible mt-4 text-sm">
          Aucun écart : cette exécution a reproduit les {unchanged} fichier
          {unchanged > 1 ? "s" : ""} à l&apos;identique.
        </p>
      ) : (
        <>
          <ul className="mt-4 space-y-5">
            {files.map((file) => (
              <li key={file.name}>
                <Fichier file={file} />
              </li>
            ))}
          </ul>
          {unchanged > 0 ? (
            <p className="faible mt-4 text-xs">
              {unchanged} autre{unchanged > 1 ? "s" : ""} fichier{unchanged > 1 ? "s" : ""}{" "}
              inchangé{unchanged > 1 ? "s" : ""}.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

function Fichier({ file }: { file: FileComparison }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <code className="font-mono text-xs">{file.name}</code>
        <span className="gravure faible text-[0.625rem]">
          {file.status === "added" ? "ajouté" : file.status === "removed" ? "supprimé" : "modifié"}
        </span>
      </div>

      {file.json ? (
        <div className="mt-2 space-y-3">
          {file.json.collections.length > 0 ? (
            <ul className="space-y-1">
              {file.json.collections.map((collection) => (
                <li key={collection.collection} className="text-xs">
                  <code className="font-mono">{collection.collection}</code>
                  <span className="faible">
                    {" "}
                    — {collection.total} entrée{collection.total > 1 ? "s" : ""} :{" "}
                    {[
                      collection.added ? `${collection.added} ajoutée${collection.added > 1 ? "s" : ""}` : null,
                      collection.removed
                        ? `${collection.removed} supprimée${collection.removed > 1 ? "s" : ""}`
                        : null,
                      collection.changed
                        ? `${collection.changed} modifiée${collection.changed > 1 ? "s" : ""}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          {file.json.changes.length > 0 ? (
            <ul className="arete divide-y border-t">
              {file.json.changes.map((change, index) => (
                <li key={`${change.path}-${index}`} className="flex flex-wrap gap-x-3 gap-y-1 py-2">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className={`voyant ${KIND_LAMPS[change.kind]}`} />
                    <code className="font-mono text-[0.6875rem]">{change.path}</code>
                  </span>
                  <span className="gravure faible text-[0.5625rem]">{KIND_LABELS[change.kind]}</span>
                  <span className="basis-full font-mono text-[0.6875rem] sm:basis-auto">
                    {change.before !== null ? (
                      <span className="line-through opacity-60">{change.before}</span>
                    ) : null}
                    {change.before !== null && change.after !== null ? (
                      <span className="faible mx-2">→</span>
                    ) : null}
                    {change.after !== null ? <span>{change.after}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          {file.json.omitted > 0 ? (
            <p className="faible text-xs">
              {file.json.omitted} écart{file.json.omitted > 1 ? "s" : ""} supplémentaire
              {file.json.omitted > 1 ? "s" : ""} non affiché{file.json.omitted > 1 ? "s" : ""} —
              ouvrez le fichier pour la liste complète.
            </p>
          ) : null}
        </div>
      ) : null}

      {file.hunks ? (
        <div className="mt-2 space-y-3">
          {file.hunks.map((hunk, index) => (
            <div key={index}>
              <p className="faible font-mono text-[0.625rem]">{hunk.header}</p>
              <pre className="bg-tole-950 mt-1 overflow-x-auto p-3 font-mono text-[0.6875rem] leading-relaxed">
                {hunk.lines.map((line, position) => (
                  <Ligne key={position} line={line} />
                ))}
              </pre>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Ligne({ line }: { line: DiffLine }) {
  const marker = line.kind === "added" ? "+" : line.kind === "removed" ? "−" : " ";
  const tint =
    line.kind === "added"
      ? "text-veille"
      : line.kind === "removed"
        ? "text-alarme"
        : "text-tole-400";

  return (
    <span className={`block ${tint}`}>
      {marker} {line.text}
    </span>
  );
}
