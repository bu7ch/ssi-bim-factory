/**
 * ─────────────────────────────────────────────────────────────────────────
 *  COMMENCEZ ICI.
 *
 *  Seul fichier à éditer pour remplacer la démonstration par les éléments
 *  de votre bureau d'études. Aucun nom de BE, préfixe de paramètre partagé
 *  ou cartouche n'est codé en dur ailleurs — ni dans le code de la plateforme,
 *  ni dans les prompts des agents.
 * ─────────────────────────────────────────────────────────────────────────
 */

export interface Brand {
  /** Nom du bureau d'études, affiché dans l'interface et injecté dans les prompts. */
  studioName: string;
  /** Nom court utilisé dans les en-têtes compacts. */
  studioShortName: string;
  /** Baseline affichée sous le titre de l'application. */
  tagline: string;
  /**
   * Préfixe des paramètres partagés Revit créés par le lot SSI.
   * Convention BIM courante : code de l'entreprise créatrice du paramètre.
   * Valeur par défaut du BE, qu'un projet peut surcharger dans son `project.md`
   * quand la convention du projet en impose une autre.
   */
  sharedParameterPrefix: string;
  /** Cartouche par défaut des livrables, repris par l'Agent 8. */
  titleBlock: TitleBlock;
  /**
   * Texte injecté en tête de chaque prompt d'agent : votre méthode, vos
   * habitudes, vos constructeurs de prédilection. C'est ce qui distingue
   * vos agents de ceux d'un autre BE.
   */
  companyContext: string;
  /**
   * Tarif du modèle, pour chiffrer un dossier. Laissé à `null` : la plateforme
   * n'affiche alors que les jetons consommés. Renseignez-le avec le tarif de
   * votre contrat — un prix codé en dur ici serait faux dans six mois, avec
   * l'air d'être juste.
   */
  modelPricing: ModelPricing | null;
}

export interface ModelPricing {
  inputPerMillion: number;
  outputPerMillion: number;
  currency: string;
}

export interface TitleBlock {
  /** Entité qui signe le livrable. */
  issuer: string;
  /** Discipline telle qu'elle apparaît au cartouche. */
  discipline: string;
  /** Indice de première diffusion. */
  defaultRevision: string;
  /** Initiales des concepteurs, format libre (ex. "CHR - CHR - FHA"). */
  defaultDesigners: string;
  /** Mention portée à la première diffusion. */
  firstIssueLabel: string;
}

export const brand: Brand = {
  studioName: "SSI Partners — Bureau d'études Sécurité Incendie",
  studioShortName: "SSI Partners",
  tagline: "Chaîne multi-agent de production des livrables SSI sous Revit",

  sharedParameterPrefix: "SSIP_",

  // Exemple de renseignement : { inputPerMillion: 15, outputPerMillion: 75, currency: "€" }
  modelPricing: null,

  titleBlock: {
    issuer: "SSI Partners",
    discipline: "SSI — Sécurité Incendie",
    defaultRevision: "C01",
    defaultDesigners: "XXX - XXX - XXX",
    firstIssueLabel: "PREMIÈRE DIFFUSION",
  },

  companyContext: `
Tu interviens pour le compte d'un bureau d'études spécialisé en Sécurité Incendie (SSI),
qui produit ses livrables sous Autodesk Revit avec une chaîne d'agents outillée par des
scripts pyRevit/Dynamo.

Méthode maison :
- Toute donnée métier absente reste \`null\` accompagnée d'un warning explicite.
  Aucune valeur n'est estimée silencieusement.
- Toute proposition technique porte sa justification et ses hypothèses de calcul.
- Les paramètres partagés créés pour le lot SSI sont préfixés par le code de
  l'entreprise responsable du lot (voir \`sharedParameterPrefix\`).
- Le projeteur valide chaque sortie avant qu'elle n'alimente l'agent suivant.
  Aucune sortie n'est définitive tant qu'elle n'est pas validée.
`.trim(),
};

/**
 * Le préfixe de paramètre partagé est une donnée de contexte projet : il est
 * injecté dans les prompts plutôt que codé en dur dans les agents. Un projet
 * peut le surcharger via `project.md` (champ « Préfixe paramètres partagés »).
 *
 * Les exemples JSON des prompts le notent `XXX_`, qui n'est la valeur de
 * personne. `dataSources.ts` dit au modèle, en tête de chaque appel, que cette
 * notation se remplace par la valeur ci-dessus.
 */
export function sharedParameter(name: string, prefix = brand.sharedParameterPrefix): string {
  return `${prefix}${name}`;
}
