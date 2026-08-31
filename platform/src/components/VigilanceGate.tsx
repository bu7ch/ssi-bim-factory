"use client";

import { useActionState, useState } from "react";

import { type ActionState, answerVigilanceAction } from "@/app/actions";
import type { VigilancePoint } from "@/lib/vigilance";

/**
 * Porte de validation : les décisions que l'agent a prises sans base ferme,
 * une par une, chacune exigeant une réponse.
 *
 * Ces phrases existaient déjà dans le `warnings` du JSON. Enfouies à la
 * trentième ligne d'un fichier, elles ne se lisaient pas. Sorties une par une
 * avec trois réponses possibles, elles se tranchent — et la réponse porte le
 * nom de son auteur.
 */

const IDLE: ActionState = { ok: true, message: "" };

export function VigilanceGate({
  clientId,
  projectId,
  slug,
  points,
}: {
  clientId: string;
  projectId: string;
  slug: string;
  points: VigilancePoint[];
}) {
  if (points.length === 0) return null;

  const pending = points.filter((point) => point.verdict === "pending").length;
  const toCorrect = points.filter((point) => point.verdict === "to_correct").length;

  return (
    <section className="plaque p-5">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <h2 className="gravure text-sm">Points de vigilance</h2>
        <p className="faible text-xs">
          {points.length} décision{points.length > 1 ? "s" : ""} prise
          {points.length > 1 ? "s" : ""} par l&apos;agent sans base ferme.
          {pending > 0
            ? ` ${pending} en attente de votre réponse — la validation reste fermée.`
            : toCorrect > 0
              ? ` ${toCorrect} à corriger : relancez l'agent plutôt que de valider.`
              : " Toutes tranchées."}
        </p>
      </div>

      <ol className="mt-4 space-y-px">
        {points.map((point, index) => (
          <li key={point.id}>
            <Point
              clientId={clientId}
              projectId={projectId}
              slug={slug}
              point={point}
              rang={index + 1}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}

const LAMPS: Record<VigilancePoint["verdict"], string> = {
  pending: "voyant-eteint",
  accepted: "text-veille",
  arbitrated: "text-essai",
  to_correct: "text-alarme",
};

const LABELS: Record<VigilancePoint["verdict"], string> = {
  pending: "à trancher",
  accepted: "accepté",
  arbitrated: "arbitré",
  to_correct: "à corriger",
};

function Point({
  clientId,
  projectId,
  slug,
  point,
  rang,
}: {
  clientId: string;
  projectId: string;
  slug: string;
  point: VigilancePoint;
  rang: number;
}) {
  const [result, action, pending] = useActionState(answerVigilanceAction, IDLE);
  const [verdict, setVerdict] = useState<string>("");

  const commentRequis = verdict === "arbitrated";

  return (
    <form action={action} className="arete border-t py-4 first:border-t-0">
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="pointId" value={point.id} />

      <div className="flex gap-3">
        <span className="gravure faible flex-none pt-0.5 text-xs tabular-nums">
          {String(rang).padStart(2, "0")}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span aria-hidden className={`voyant self-center ${LAMPS[point.verdict]}`} />
            <span className="gravure text-[0.625rem]">{LABELS[point.verdict]}</span>
            <code className="faible font-mono text-[0.625rem]">{point.source}</code>
          </div>

          <p className="mt-1.5 text-sm">{point.statement}</p>

          {point.verdict === "pending" ? (
            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap gap-2">
                <Choix value="accepted" verdict={verdict} onPick={setVerdict}>
                  Accepté
                </Choix>
                <Choix value="arbitrated" verdict={verdict} onPick={setVerdict}>
                  Arbitré
                </Choix>
                <Choix value="to_correct" verdict={verdict} onPick={setVerdict}>
                  À corriger
                </Choix>
              </div>

              {verdict ? (
                <>
                  <input
                    name="comment"
                    required={commentRequis}
                    minLength={commentRequis ? 5 : 0}
                    placeholder={
                      commentRequis
                        ? "Ce qui a été décidé, et avec qui — obligatoire pour un arbitrage"
                        : "Commentaire (facultatif)"
                    }
                    className="saisie w-full px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={pending}
                    className="gravure bg-essai hover:bg-essai-ink px-4 py-2 text-[0.6875rem] text-white transition-colors disabled:opacity-35"
                  >
                    {pending ? "Enregistrement…" : "Enregistrer la réponse"}
                  </button>
                </>
              ) : null}
            </div>
          ) : (
            <p className="faible mt-1.5 text-xs">
              {point.comment ? `« ${point.comment} » — ` : ""}
              {point.answered_by}
              {point.answered_at ? `, le ${new Date(point.answered_at).toLocaleDateString("fr-FR")}` : ""}
            </p>
          )}

          {!result.ok && result.message ? (
            <p className="border-l-alarme mt-2 border-l-2 px-3 py-2 text-xs">{result.message}</p>
          ) : null}
        </div>
      </div>
    </form>
  );
}

/** Bouton radio déguisé : le choix arme le formulaire, il ne l'envoie pas. */
function Choix({
  value,
  verdict,
  onPick,
  children,
}: {
  value: string;
  verdict: string;
  onPick: (value: string) => void;
  children: React.ReactNode;
}) {
  const actif = verdict === value;

  return (
    <label
      className={`gravure arete cursor-pointer border px-3 py-1.5 text-[0.625rem] transition-colors ${
        actif ? "bg-essai text-white" : "hover:bg-tole-200/50 dark:hover:bg-tole-900"
      }`}
    >
      <input
        type="radio"
        name="verdict"
        value={value}
        checked={actif}
        onChange={() => onPick(value)}
        className="sr-only"
      />
      {children}
    </label>
  );
}
