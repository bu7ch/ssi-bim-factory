/**
 * Découpage du texte d'un document contractuel en articles citables.
 *
 * Un CCTP transmis d'un bloc ne se cite pas : l'agent écrirait « selon le
 * CCTP » sans qu'on puisse retrouver la phrase. Découpé par article, chaque
 * passage porte sa référence — `[CCTP art. 2.1.3, p. 12]` — et un point de
 * vigilance peut renvoyer à l'endroit exact du document signé.
 *
 * Ce module ne lit aucun fichier : il reçoit le texte page par page, tel que
 * l'extraction le rend. C'est ce qui le rend testable sans document client.
 */

export interface DocumentSection {
  /** Numéro d'article (« 2.1.3 »), ou `null` hors article : page de garde, fiche sans numérotation. */
  ref: string | null;
  title: string;
  pageStart: number;
  pageEnd: number;
  text: string;
}

export interface ExtractedDocument {
  /** Nom court cité dans les références : « CCTP », « CCFSSI », nom de la fiche. */
  label: string;
  file: string;
  sha256: string;
  pageCount: number;
  sections: DocumentSection[];
}

/** Lignes examinées en haut et en bas de chaque page pour y chercher en-têtes et pieds. */
const MARGIN_LINES = 4;
const TOC_LINE = /(\.{3,}|…{2,}|(\. ){3,})\s*\d+\s*$/;
/** À partir de ce nombre d'entrées, la page est une page de sommaire. */
const TOC_PAGE_ENTRIES = 3;
const PAGE_NUMBER = /^(page\s*)?\d{1,4}(\s*(\/|sur)\s*\d{1,4})?$/i;

function normalizeLine(line: string): string {
  return line.replace(/\s+/g, " ").trim();
}

/**
 * Clé de comparaison des marges. Une ligne longue est comparée chiffres
 * masqués, pour qu'un pied « Indice P11 Page 40 sur 53 » se reconnaisse d'une
 * page à l'autre ; une ligne courte l'est telle quelle, sans quoi « Article 3 »
 * et « Article 4 » passeraient pour la même.
 */
function marginKey(line: string): string {
  const masked = line.replace(/\d+/g, "#");
  return masked.length >= 15 ? masked : line;
}

/**
 * Une page de sommaire perd tout ce qui précède sa dernière entrée : une entrée
 * sur deux lignes n'a de points de suite que sur la seconde, et la première
 * passerait sinon pour un titre — qui fausserait toute la numérotation après.
 */
function dropTableOfContents(lines: string[]): string[] {
  const entries = lines.filter((line) => TOC_LINE.test(line)).length;
  if (entries < TOC_PAGE_ENTRIES) return lines.filter((line) => !TOC_LINE.test(line));

  const last = lines.reduce((found, line, index) => (TOC_LINE.test(line) ? index : found), -1);
  return lines.slice(last + 1);
}

/**
 * Retire ce qui se répète sans rien dire : en-têtes d'affaire, pieds de page
 * légaux, numéros de page, lignes de sommaire. Une ligne n'est tenue pour
 * répétée que si elle revient dans la marge d'au moins la moitié des pages —
 * et jamais sur un document de moins de trois pages, où rien ne permet de
 * distinguer un en-tête d'un titre.
 */
export function cleanPages(pages: string[]): string[] {
  const split = pages.map((page) => page.split(/\r?\n/).map(normalizeLine));

  const repeated = new Set<string>();
  if (pages.length >= 3) {
    const counts = new Map<string, number>();
    for (const lines of split) {
      const content = lines.filter((line) => line.length > 0);
      const margins = [...content.slice(0, MARGIN_LINES), ...content.slice(-MARGIN_LINES)];
      for (const key of new Set([...margins].map(marginKey))) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const threshold = Math.max(3, Math.ceil(pages.length / 2));
    for (const [line, count] of counts) if (count >= threshold) repeated.add(line);
  }

  return split.map((lines) =>
    dropTableOfContents(lines.filter((line) => !repeated.has(marginKey(line)) && !PAGE_NUMBER.test(line)))
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
}

interface Heading {
  /** Référence imprimée : « 2.1.3 », ou « IV » pour une partie. */
  ref: string;
  /** Numérotation décimale ; vide pour une partie en chiffres romains, hors séquence. */
  numbers: number[];
  title: string;
  /**
   * Titre de chapitre (« CHAPITRE 3 – … ») : assez sûr pour se passer de la
   * séquence. « Article 2.12.1.1 » ne l'est pas — c'est aussi la façon dont un
   * CCTP cite une norme.
   */
  chapter: boolean;
}

const HEADING =
  /^(?:(CHAPITRE|CHAPTIRE|ARTICLE)\s+)?(\d{1,2}(?:\.\d{1,2}){0,5})\.?\s*(?:[-–—:]\s*)?(\S.*)$/iu;
const CHAPTER_TITLE = /^(?:CHAPITRE|CHAPTIRE)\s+\d{1,2}\s*[-–—:]?\s*(.*)$/iu;

const ROMAN_PART = /^(I{1,3}|IV|VI{0,3}|IX|XI{0,2})\.?\s+(.+)$/u;

/**
 * « IV TABLEAUX DES ZONES ET CORRELATIONS ». Un « X » ou un « V » ouvre aussi
 * bien une case cochée de tableau : la partie exige un intitulé en capitales,
 * d'au moins un vrai mot.
 */
function parseRomanPart(line: string): Heading | null {
  const match = ROMAN_PART.exec(line);
  if (!match || match[1] === undefined || match[2] === undefined) return null;
  const title = match[2].trim();
  if (/\p{Ll}/u.test(title) || title.length < 8 || !/\p{Lu}{4,}/u.test(title)) return null;
  return { ref: match[1], numbers: [], title, chapter: true };
}

function parseHeading(line: string): Heading | null {
  const part = parseRomanPart(line);
  if (part) return part;

  const match = HEADING.exec(line);
  if (!match || match[2] === undefined || match[3] === undefined) return null;

  let title = match[3].trim();
  // Un titre commence par une majuscule et reste court ; « 2 heures nécessaires
  // pour l'installation » est une phrase qui commence par un nombre.
  if (!/^\p{Lu}/u.test(title) || title.length > 120 || /[,;]$/.test(title)) return null;

  const prefix = match[1]?.toUpperCase();
  let chapter = prefix === "CHAPITRE" || prefix === "CHAPTIRE";
  // « 3 CHAPITRE 3 – SYSTEME… » : le numéro est dit deux fois, le titre une.
  const repeated = CHAPTER_TITLE.exec(title);
  if (repeated) {
    chapter = true;
    if (repeated[1]) title = repeated[1].trim();
  }

  return { ref: match[2], numbers: match[2].split(".").map(Number), title, chapter };
}

/** Titres récents contre lesquels un candidat est éprouvé. */
const RECENT_HEADINGS = 6;

/**
 * Un numéro n'est un titre que s'il prolonge la numérotation en cours : enfant,
 * frère suivant, ou suivant d'un ancêtre — avec un saut d'un rang toléré, pour
 * un titre perdu à l'extraction. « 10 Computer Rooms » au milieu de l'article
 * 1.1 n'en prolonge aucun.
 */
function follows(previous: number[] | null, next: number[]): boolean {
  // Premier titre : un extrait peut commencer à « 2.4 », mais un nombre seul
  // en page de garde (« 50 Rue Albert ») ou un numéro de téléphone n'ouvre rien.
  if (previous === null) {
    return next.every((n) => n <= 20) && (next.length >= 2 || next.every((n) => n <= 1));
  }

  for (let level = 0; level <= previous.length; level += 1) {
    if (next.length <= level) return false;
    const samePrefix = previous.slice(0, level).every((n, i) => next[i] === n);
    if (!samePrefix) return false;

    const base = level < previous.length ? (previous[level] ?? 0) : 0;
    const value = next[level] ?? 0;
    if ((value === base + 1 || value === base + 2) && next.slice(level + 1).every((n) => n === 1)) {
      return true;
    }
  }
  return false;
}

/**
 * Découpe en articles. Ce qui précède le premier titre est gardé sans
 * référence. Un document sans aucun titre reconnu — une fiche technique — est
 * découpé par page : la page reste une référence que le projeteur peut ouvrir.
 */
export function splitSections(pages: string[]): DocumentSection[] {
  const sections: DocumentSection[] = [];
  let current: DocumentSection | null = null;
  // Les CCTP réels ne tiennent pas toujours leur numérotation : un chapitre 3
  // repart à « 1.1 », puis glisse un « 3.1.1 », puis reprend à « 1.8 ». Un
  // candidat est donc éprouvé contre les derniers titres retenus, et un
  // chapitre autorise sa numérotation à repartir de 1. La référence citée reste
  // le numéro imprimé : c'est lui que le projeteur retrouvera, page à l'appui.
  const recent: number[][] = [];
  let afterChapter = false;
  const body: string[][] = [];

  const close = () => {
    if (!current) return;
    current.text = (body.pop() ?? []).join("\n").trim();
    if (current.ref !== null || current.text.length > 0) sections.push(current);
  };

  pages.forEach((page, index) => {
    const pageNumber = index + 1;
    for (const line of page.split("\n")) {
      const heading = parseHeading(line);
      const accepted =
        heading !== null &&
        (heading.chapter ||
          (afterChapter && heading.numbers.every((n) => n <= 1)) ||
          (recent.length === 0
            ? follows(null, heading.numbers)
            : recent.some((numbers) => follows(numbers, heading.numbers))));
      if (heading && accepted) {
        close();
        if (heading.numbers.length > 0) recent.push(heading.numbers);
        if (recent.length > RECENT_HEADINGS) recent.shift();
        afterChapter = heading.chapter;
        current = {
          ref: heading.ref,
          title: heading.title,
          pageStart: pageNumber,
          pageEnd: pageNumber,
          text: "",
        };
        body.push([]);
        continue;
      }

      if (line.trim().length === 0 && !current) continue;
      if (!current) {
        current = { ref: null, title: "", pageStart: pageNumber, pageEnd: pageNumber, text: "" };
        body.push([]);
      }
      body[body.length - 1]?.push(line);
      if (line.trim().length > 0) (current as DocumentSection).pageEnd = pageNumber;
    }
  });
  close();

  if (sections.some((section) => section.ref !== null)) return sections;

  return pages
    .map((page, index) => ({ ref: null, title: "", pageStart: index + 1, pageEnd: index + 1, text: page.trim() }))
    .filter((section) => section.text.length > 0);
}

function pages(section: DocumentSection): string {
  return section.pageStart === section.pageEnd
    ? `p. ${section.pageStart}`
    : `p. ${section.pageStart}-${section.pageEnd}`;
}

/** Texte transmis au modèle : un intertitre citable par article. */
export function renderDocument(document: ExtractedDocument): string {
  const heading = `### ${document.label} (${document.file})`;
  const fingerprint = document.sha256.slice(0, 12);

  if (document.sections.length === 0) {
    return [
      `${heading} — présent, mais aucun texte extractible (PDF scanné ?), empreinte ${fingerprint}.`,
      "Son contenu ne t'est pas transmis : ne suppose rien de ce qu'il prescrit, et signale-le en point de vigilance s'il te manque.",
    ].join("\n");
  }

  return [
    `${heading} — texte extrait de ${document.pageCount} page(s), empreinte ${fingerprint}.`,
    `Cite-le sous la forme [${document.label} art. 2.1.3] ou [${document.label}, p. 4]. ` +
      "L'extraction peut déformer les tableaux : en cas de doute sur une valeur lue dans un tableau, dis-le.",
    "",
    ...document.sections.map((section) => {
      const ref = section.ref ? ` art. ${section.ref}` : "";
      const title = section.title ? ` ${section.title}` : "";
      const label = `#### [${document.label}${ref}, ${pages(section)}]${title}`;
      return section.text ? `${label}\n\n${section.text}\n` : `${label}\n`;
    }),
  ].join("\n");
}
