import Link from "next/link";
import { notFound } from "next/navigation";

import { ACTIVE_SLUGS, getAgent, isAgentSlug } from "@/lib/agents";
import { modelFor } from "@/lib/dataSources";

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return ACTIVE_SLUGS.map((slug) => ({ slug }));
}

/**
 * Prompt d'un agent, en lecture seule, sur sa propre page.
 *
 * Il vivait au bas de la page de l'agent, où ses vingt kilo-octets voyageaient
 * à chaque affichage — pour un texte qu'on consulte une fois par projet. Le
 * sortir allège toutes les pages d'agents sans rien retirer à la consultation.
 */
export default async function PromptPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isAgentSlug(slug)) notFound();

  const agent = await getAgent(slug);

  return (
    <div className="space-y-6">
      <nav className="faible text-sm">
        <Link href="/" className="hover:underline">
          Tableau de bord
        </Link>
        {" / "}
        <Link href={`/agents/${agent.slug}`} className="hover:underline">
          {agent.prettyName}
        </Link>
        {" / Prompt"}
      </nav>

      <header>
        <p className="gravure faible text-[0.625rem]">Prompt système — lecture seule</p>
        <h1 className="gravure mt-1 text-2xl leading-none">{agent.prettyName}</h1>
        <p className="faible mt-2 text-sm">
          Source : <code className="font-mono">.claude/agents/{agent.slug}.md</code> · palier{" "}
          <code className="font-mono">{agent.model}</code> →{" "}
          <code className="font-mono">{modelFor(agent)}</code> · outils{" "}
          <code className="font-mono">{agent.tools.join(", ") || "—"}</code>. Le fichier est relu à
          chaque requête : l&apos;éditer suffit à changer le comportement de l&apos;agent.
        </p>
      </header>

      <pre className="plaque overflow-auto p-5 font-mono text-xs leading-relaxed whitespace-pre-wrap">
        {agent.prompt}
      </pre>
    </div>
  );
}
