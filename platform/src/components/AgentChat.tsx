"use client";

import { useActionState, useEffect, useRef } from "react";

import { type ActionState, clearChatAction, sendChatMessageAction } from "@/app/actions";
import type { ChatMessage } from "@/lib/chat";

/**
 * Conversation avec un agent.
 *
 * Le fil est rendu côté serveur à chaque tour : pas de streaming, l'envoi
 * recharge la page avec la réponse. Un message qui a produit des fichiers
 * porte le bandeau correspondant — produire depuis le chat a exactement les
 * mêmes effets que le bouton « Lancer ».
 */
export function AgentChat({
  clientId,
  projectId,
  slug,
  agentName,
  messages,
  demoMode,
}: {
  clientId: string;
  projectId: string;
  slug: string;
  agentName: string;
  messages: ChatMessage[];
  demoMode: boolean;
}) {
  const [sent, send, sending] = useActionState(sendChatMessageAction, IDLE);
  const [cleared, clear, clearing] = useActionState(clearChatAction, IDLE);
  const input = useRef<HTMLTextAreaElement>(null);
  const bottom = useRef<HTMLDivElement>(null);

  // Après un envoi réussi, vider la saisie et faire défiler jusqu'au dernier tour.
  useEffect(() => {
    if (!sending && sent.ok && sent.message && input.current) input.current.value = "";
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [sending, sent]);

  return (
    <section className="plaque">
      <header className="arete flex flex-wrap items-baseline gap-x-6 gap-y-2 border-b px-5 py-4">
        <h2 className="gravure text-sm">Conversation — {agentName}</h2>
        <p className="faible text-xs">
          {demoMode
            ? "Mode démonstration : réponses limitées, mais la production de fichiers est réelle."
            : "L'agent répond avec le contexte projet et les sorties amont validées."}
        </p>
        {messages.length > 0 ? (
          <form action={clear} className="ml-auto">
            <Hidden clientId={clientId} projectId={projectId} slug={slug} />
            <button
              type="submit"
              disabled={clearing}
              className="gravure faible arete border border-dashed px-3 py-1.5 text-[0.625rem] disabled:opacity-35"
            >
              Effacer
            </button>
          </form>
        ) : null}
      </header>

      <div className="max-h-[32rem] space-y-5 overflow-y-auto px-5 py-4">
        {messages.length === 0 ? (
          <p className="faible text-sm">
            Aucun échange. Demandez à l&apos;agent de justifier une hypothèse, de reprendre une
            règle, ou de produire sa sortie.
          </p>
        ) : (
          messages.map((message, index) => (
            <Bubble key={`${message.at}-${index}`} message={message} />
          ))
        )}
        <div ref={bottom} />
      </div>

      <form action={send} className="arete border-t px-5 py-4">
        <Hidden clientId={clientId} projectId={projectId} slug={slug} />
        <textarea
          ref={input}
          name="message"
          rows={5}
          required
          minLength={2}
          placeholder={
            demoMode
              ? "« pourquoi ce choix ? » pour interroger l'agent, « lance » pour qu'il produise."
              : "« refais le zoning avec une ZD par compartiment coupe-feu »"
          }
          className="saisie w-full resize-y px-3.5 py-3"
        />
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={sending}
            className="gravure bg-essai hover:bg-essai-ink px-4 py-2 text-[0.6875rem] text-white transition-colors disabled:opacity-35"
          >
            {sending ? "Envoi…" : "Envoyer"}
          </button>
          <p className="faible text-xs">
            Une réponse contenant du JSON écrit les fichiers de sortie et remet la validation à
            zéro.
          </p>
        </div>

        {!sent.ok && sent.message ? <Erreur>{sent.message}</Erreur> : null}
        {!cleared.ok && cleared.message ? <Erreur>{cleared.message}</Erreur> : null}
      </form>
    </section>
  );
}

function Erreur({ children }: { children: React.ReactNode }) {
  return <p className="border-l-alarme mt-3 border-l-2 px-3 py-2 text-xs">{children}</p>;
}

function Bubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={isUser ? "flex justify-end" : "flex justify-start"}>
      <div className={`max-w-[85%] ${isUser ? "text-right" : ""}`}>
        <p className="gravure faible mb-1.5 text-[0.5625rem]">
          {isUser ? "Projeteur" : "Agent"}
          {message.demo ? " · démonstration" : ""}
        </p>

        <div
          className={`space-y-2.5 px-4 py-3 text-[0.9375rem] leading-relaxed ${
            message.error
              ? "plaque border-l-alarme border-l-2"
              : isUser
                ? "bg-essai text-left text-white"
                : "bg-tole-200/60 dark:bg-tole-900"
          }`}
        >
          <Markdown text={message.content} />
        </div>

        {message.files && message.files.length > 0 ? (
          <p className="gravure text-veille-ink dark:text-veille mt-1.5 flex items-center gap-2 text-[0.625rem]">
            <span aria-hidden className="voyant text-veille" />
            {message.files.length} fichier{message.files.length > 1 ? "s" : ""} écrit
            {message.files.length > 1 ? "s" : ""} : {message.files.join(", ")}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Rendu markdown minimal : blocs de code délimités, gras et code inline.
 *
 * Les agents répondent en markdown avec des blocs ```json — un bloc doit être
 * lisible et défilable, pas noyé dans le texte. Le sous-ensemble s'arrête là :
 * une dépendance de rendu markdown complète serait disproportionnée pour ce
 * dont un fil de conversation a besoin.
 */
function Markdown({ text }: { text: string }) {
  // Segments pairs = texte, impairs = contenu des blocs de code.
  const segments = text.split(/```(?:[a-zA-Z]*\n)?/);

  return (
    <>
      {segments.map((segment, index) =>
        index % 2 === 1 ? (
          <pre
            key={index}
            className="bg-tole-950 text-tole-100 max-h-72 overflow-auto p-3.5 font-mono text-[0.8125rem] leading-relaxed"
          >
            {segment.trimEnd()}
          </pre>
        ) : segment.trim() === "" ? null : (
          <p key={index} className="whitespace-pre-wrap">
            {inline(segment.trim())}
          </p>
        ),
      )}
    </>
  );
}

function inline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        // Une référence citée dans une phrase est ce qu'on relit le plus :
        // elle se distingue par la chasse, pas en s'effaçant.
        <code key={index} className="rounded-sm bg-current/10 px-1 py-0.5 font-mono text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

function Hidden({
  clientId,
  projectId,
  slug,
}: {
  clientId: string;
  projectId: string;
  slug: string;
}) {
  return (
    <>
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="slug" value={slug} />
    </>
  );
}

const IDLE: ActionState = { ok: true, message: "" };
