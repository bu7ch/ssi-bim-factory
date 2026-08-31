import { NextResponse } from "next/server";

import { buildDossier, toMarkdown } from "@/lib/dossier";
import { assertSafeId } from "@/lib/paths";
import { readActiveProject } from "@/lib/session";

/**
 * Téléchargement du dossier de traçabilité au format texte, pour archivage à
 * côté du livrable signé. Le markdown est délibéré : il se relit dans dix ans
 * sans la plateforme qui l'a produit.
 */
export async function GET(): Promise<NextResponse> {
  const active = await readActiveProject();
  if (!active) {
    return NextResponse.json({ error: "Aucun projet actif." }, { status: 404 });
  }

  assertSafeId(active.clientId, "client");
  assertSafeId(active.projectId, "projet");

  const dossier = await buildDossier(active.clientId, active.projectId);
  const date = dossier.generatedAt.slice(0, 10);

  return new NextResponse(toMarkdown(dossier), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${active.projectId}_tracabilite_${date}.md"`,
    },
  });
}
