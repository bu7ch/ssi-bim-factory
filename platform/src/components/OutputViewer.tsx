"use client";

import { useState } from "react";

/**
 * Visualiseur des sorties d'un agent.
 *
 * Chaque fichier est une spécification destinée à un script pyRevit : on
 * l'affiche tel quel et on permet de l'exporter. L'exécution dans la maquette
 * relève de `RevitBridge` : elle consomme la spécification **entière**, pas le
 * fichier affiché — la mettre ici laissait croire qu'on exécutait l'onglet
 * courant.
 */
export function OutputViewer({
  clientId,
  projectId,
  slug,
  files,
}: {
  clientId: string;
  projectId: string;
  slug: string;
  /**
   * `preview` est borné côté serveur : une spécification de plusieurs
   * centaines d'équipements n'a pas à traverser le réseau en entier pour être
   * survolée. Le fichier complet reste à un clic, par le lien d'export.
   */
  files: { name: string; preview: string; truncated: boolean; bytes: number }[];
}) {
  const [activeName, setActiveName] = useState(files[0]?.name ?? "");

  if (files.length === 0) {
    return (
      <p className="faible text-sm">
        Aucune sortie pour l&apos;instant. Lancez l&apos;agent pour produire sa spécification JSON.
      </p>
    );
  }

  const active = files.find((file) => file.name === activeName) ?? files[0];
  if (!active) return null;

  const exportUrl =
    `/api/export?client=${encodeURIComponent(clientId)}&project=${encodeURIComponent(projectId)}` +
    `&agent=${encodeURIComponent(slug)}&file=${encodeURIComponent(active.name)}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {files.map((file) => (
          <button
            key={file.name}
            type="button"
            onClick={() => setActiveName(file.name)}
            className={`arete border px-3 py-1.5 font-mono text-[0.6875rem] transition-colors ${
              file.name === active.name
                ? "bg-tole-900 text-tole-50 dark:bg-tole-100 dark:text-tole-950 border-transparent"
                : "hover:bg-tole-100 dark:hover:bg-tole-900"
            }`}
          >
            {file.name}
          </button>
        ))}

        <span className="faible ml-auto font-mono text-[0.6875rem] tabular-nums">
          {formatBytes(active.bytes)}
        </span>
      </div>

      <pre className="bg-tole-950 text-tole-100 max-h-[28rem] overflow-auto p-4 font-mono text-[0.6875rem] leading-relaxed">
        {active.preview}
      </pre>

      {active.truncated ? (
        <p className="faible text-xs">
          Aperçu tronqué — {formatBytes(active.bytes)} au total. Exportez le fichier pour
          l&apos;intégralité.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={exportUrl}
          download
          className="gravure arete hover:bg-tole-100 dark:hover:bg-tole-900 border px-3 py-2 text-[0.6875rem]"
        >
          Exporter {active.name}
        </a>
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  return bytes < 1024 ? `${bytes} o` : `${(bytes / 1024).toFixed(1)} ko`;
}
