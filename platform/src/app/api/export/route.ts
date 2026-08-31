import fs from "node:fs/promises";
import path from "node:path";
import { type NextRequest, NextResponse } from "next/server";

import { getAgent, isAgentSlug } from "@/lib/agents";
import { agentOutputDir, assertSafeId } from "@/lib/paths";

/**
 * Téléchargement d'une sortie d'agent, pour transmission au script Dynamo.
 *
 * Le fichier est résolu à l'intérieur du dossier de sortie de l'agent et la
 * résolution est vérifiée après coup : rien ne sort de `outputs/`.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const query = request.nextUrl.searchParams;
  const clientId = query.get("client") ?? "";
  const projectId = query.get("project") ?? "";
  const slug = query.get("agent") ?? "";
  const file = query.get("file") ?? "";

  if (!isAgentSlug(slug)) {
    return NextResponse.json({ error: `Agent inconnu : ${slug}` }, { status: 400 });
  }

  try {
    assertSafeId(clientId, "client");
    assertSafeId(projectId, "projet");
    for (const segment of file.split("/")) assertSafeId(segment, "fichier");
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Paramètres invalides" },
      { status: 400 },
    );
  }

  const agent = await getAgent(slug);
  const root = agentOutputDir(clientId, projectId, agent.produces);
  const target = path.resolve(root, file);

  if (!target.startsWith(path.resolve(root) + path.sep)) {
    return NextResponse.json({ error: "Chemin hors du dossier de sortie" }, { status: 400 });
  }

  let content: string;
  try {
    content = await fs.readFile(target, "utf8");
  } catch {
    return NextResponse.json({ error: `Fichier introuvable : ${file}` }, { status: 404 });
  }

  const name = path.basename(target);
  return new NextResponse(content, {
    headers: {
      "Content-Type": name.endsWith(".json")
        ? "application/json; charset=utf-8"
        : "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${projectId}_${name}"`,
    },
  });
}
