import { describe, expect, it } from "vitest";

import { cleanPages, renderDocument, splitSections } from "@/lib/sections";

/**
 * Les pages sont écrites à la main, sur le modèle des CCTP et CCFSSI reçus :
 * en-têtes d'affaire répétés, sommaire à points de suite, numérotation
 * « 2.1.3. » ou « 2.1.3 », chiffres en début de ligne qui ne sont pas des
 * titres. Aucun document client n'entre dans le dépôt.
 */

const HEADER = "Affaire n° : 2509003      Cahier des charges fonctionnel S.S.I.      Le 04/11/2025";
const FOOTER = "SAS au capital de 15 000 € - RCS Pontoise 452 634 116";

function page(n: number, ...lines: string[]): string {
  // L'espacement de l'en-tête varie d'une page à l'autre, comme à l'extraction.
  const header = HEADER.replace(/ {6}/g, " ".repeat(2 + (n % 5)));
  return [header, ...lines, FOOTER, `Page ${n} / 6`].join("\n");
}

describe("cleanPages", () => {
  it("retire en-têtes et pieds répétés, même à espacement ou numéro de page variables", () => {
    const pages = [1, 2, 3, 4].map((n) => page(n, `Contenu ${n}`));

    const cleaned = cleanPages(pages);

    expect(cleaned).toEqual(["Contenu 1", "Contenu 2", "Contenu 3", "Contenu 4"]);
  });

  it("garde une ligne qui ne revient que sur une minorité de pages", () => {
    const pages = [
      "Détection\nVoir article 2.1",
      "Mise en sécurité\nVoir article 2.1",
      "Câblage",
      "Alimentation",
      "Essais",
    ];

    expect(cleanPages(pages)[0]).toBe("Détection\nVoir article 2.1");
  });

  it("ne traite pas comme répétée une ligne d'un document de deux pages", () => {
    expect(cleanPages(["Titre\nA", "Titre\nB"])).toEqual(["Titre\nA", "Titre\nB"]);
  });

  it("retire un pied de page dont seul le numéro de page change", () => {
    const pages = [1, 2, 3].map((n) => `Contenu ${n}\nDate : 31/10/2025 Indice : P11 Page ${n} sur 53`);

    expect(cleanPages(pages)).toEqual(["Contenu 1", "Contenu 2", "Contenu 3"]);
  });

  it("retire un sommaire entier, entrées sur deux lignes comprises, et garde ce qui le suit", () => {
    const cleaned = cleanPages([
      [
        "2.4.3 NORMES ET REGLES DE SECURITE ............ 27",
        "2.4.4 INSTALLATIONS CLASSEES POUR LA PROTECTION DE L’ENVIRONNEMENT ...27",
        "2.4.6 NORMES ET REGLEMENTS DES INSTALLATIONS TECHNIQUES LIEES AU",
        "PRESENT LOT ........................ 28",
        "2.4.7 INSTALLATIONS TECHNIQUES ....... 28",
        "1 CHAPITRE 1 - GENERALITES",
        "Le présent document…",
      ].join("\n"),
    ]);

    expect(cleaned).toEqual(["1 CHAPITRE 1 - GENERALITES\nLe présent document…"]);
  });

  it("retire les lignes de sommaire à points de suite", () => {
    const cleaned = cleanPages([
      "SOMMAIRE\n2.1.3 Scénarii de mise en sécurité ........................ 12\n2.4 Câblage ..... 14",
    ]);

    expect(cleaned).toEqual(["SOMMAIRE"]);
  });
});

describe("splitSections", () => {
  it("découpe sur les titres numérotés, avec ou sans point final", () => {
    const sections = splitSections([
      "1.1. Préambule\nLe présent cahier…",
      "1.2 Description sommaire\nR+1 : bureaux\n2.1. Fonctions essentielles\n2.1.1. Détection\nDétecteurs ponctuels.",
    ]);

    expect(sections.map((s) => [s.ref, s.title, s.pageStart, s.pageEnd])).toEqual([
      ["1.1", "Préambule", 1, 1],
      ["1.2", "Description sommaire", 2, 2],
      ["2.1", "Fonctions essentielles", 2, 2],
      ["2.1.1", "Détection", 2, 2],
    ]);
    expect(sections[3]?.text).toBe("Détecteurs ponctuels.");
  });

  it("étend une section sur les pages suivantes", () => {
    const sections = splitSections(["2.4. Câblage\nDébut", "suite du câblage", "2.5. Alimentation\nAES"]);

    expect(sections[0]).toMatchObject({ ref: "2.4", pageStart: 1, pageEnd: 2, text: "Début\nsuite du câblage" });
  });

  it("ne prend pas pour un titre un nombre en début de ligne hors séquence", () => {
    const sections = splitSections([
      "1.1 Principe architectural\n10 Computer Rooms d’environ 1047m² chacune\n2 heures nécessaires pour l’installation\n1.2 Prestations",
    ]);

    expect(sections.map((s) => s.ref)).toEqual(["1.1", "1.2"]);
    expect(sections[0]?.text).toContain("10 Computer Rooms");
  });

  it("tolère un titre manqué à l'extraction, pas un saut arbitraire", () => {
    const sections = splitSections(["2.1 A\n2.3 C\ntexte\n2.9 Pas un titre\n2.4 D"]);

    expect(sections.map((s) => s.ref)).toEqual(["2.1", "2.3", "2.4"]);
  });

  it("suit les changements de chapitre", () => {
    const sections = splitSections(["2.5.3 Fin du chapitre 2\nx\n3.1 Début du chapitre 3\ny\n4 Chapitre 4\n4.1 Suite"]);

    expect(sections.map((s) => s.ref)).toEqual(["2.5.3", "3.1", "4", "4.1"]);
  });

  it("reconnaît les titres « CHAPITRE n – … » et « ARTICLE n »", () => {
    const sections = splitSections(["CHAPITRE 3 – SYSTEME DE SECURITE INCENDIE\nx\nArticle 3.1 : Détection\ny"]);

    expect(sections.map((s) => [s.ref, s.title])).toEqual([
      ["3", "SYSTEME DE SECURITE INCENDIE"],
      ["3.1", "Détection"],
    ]);
  });

  it("reconnaît « n CHAPITRE n - … » et en retire la redite", () => {
    const sections = splitSections(["1 CHAPTIRE 1 - GENERALITES\nx\n1.1 Principe\ny"]);

    expect(sections.map((s) => [s.ref, s.title])).toEqual([
      ["1", "GENERALITES"],
      ["1.1", "Principe"],
    ]);
  });

  it("suit une numérotation qui repart à 1.1 dans un chapitre, sans prendre une citation de norme pour un titre", () => {
    const sections = splitSections([
      [
        "2.7 TERMINOLOGIE",
        "3 CHAPITRE 3 – SYSTEME DE SECURITE INCENDIE",
        "1.1 PREAMBULE",
        "1.2 SYSTEME DE DÉTECTION INCENDIE (SDI)",
        "3.1.1 Baie Aveugle",
        "Confirmation d’alarme feu pour système d’extinction",
        "Article 2.12.1.1. : Confirmation d’alarme feu par des détecteurs de fumée",
        "1.3 DEFINITION DES ZONES",
        "3.2 PHASAGE",
        "4 CHAPITRE 4 – CHEMINEMENT",
        "1.4 Généralités",
      ].join("\n"),
    ]);

    expect(sections.map((s) => s.ref)).toEqual(["2.7", "3", "1.1", "1.2", "3.1.1", "1.3", "3.2", "4", "1.4"]);
    expect(sections[4]?.text).toContain("Article 2.12.1.1.");
  });

  it("reconnaît les parties en chiffres romains, sans prendre une case de tableau pour l'une d'elles", () => {
    const sections = splitSections([
      [
        "I GENERALITES",
        "1.1. Préambule",
        "II DESCRIPTION DE L’INSTALLATION",
        "2.1. Fonctions essentielles",
        "III PROCEDURES – PHASES REALISATION ET RECEPTION",
        "3.1. Dossier d’identité",
        "IV TABLEAUX DES ZONES ET CORRELATIONS",
        "ZONES D’ALARME (Z.A.)",
        "X ZA 1 ZC 1",
        "V X X",
        "TN PAR14 - DATA ZA 1 X X X",
      ].join("\n"),
    ]);

    expect(sections.map((s) => [s.ref, s.title])).toEqual([
      ["I", "GENERALITES"],
      ["1.1", "Préambule"],
      ["II", "DESCRIPTION DE L’INSTALLATION"],
      ["2.1", "Fonctions essentielles"],
      ["III", "PROCEDURES – PHASES REALISATION ET RECEPTION"],
      ["3.1", "Dossier d’identité"],
      ["IV", "TABLEAUX DES ZONES ET CORRELATIONS"],
    ]);
    expect(sections[6]?.text).toContain("X ZA 1 ZC 1\nV X X");
  });

  it("garde ce qui précède le premier titre, sans référence d'article", () => {
    const sections = splitSections(["Maître d'ouvrage : X\nAffaire 2509003", "1.1 Préambule\ntexte"]);

    expect(sections[0]).toMatchObject({ ref: null, pageStart: 1, pageEnd: 1, text: "Maître d'ouvrage : X\nAffaire 2509003" });
    expect(sections[1]?.ref).toBe("1.1");
  });

  it("découpe par page un document sans titres numérotés (fiche technique)", () => {
    const sections = splitSections(["Détecteur IQ8Quad\nVeille 45 µA", "", "Alarme 18 mA"]);

    expect(sections.map((s) => [s.ref, s.pageStart, s.text])).toEqual([
      [null, 1, "Détecteur IQ8Quad\nVeille 45 µA"],
      [null, 3, "Alarme 18 mA"],
    ]);
  });

  it("ne rend rien pour un document sans texte", () => {
    expect(splitSections(["", "  \n "])).toEqual([]);
  });
});

describe("renderDocument", () => {
  const base = { label: "CCTP", file: "cctp.pdf", sha256: "a".repeat(64), pageCount: 53 };

  it("étiquette chaque section par sa référence d'article et ses pages", () => {
    const text = renderDocument({
      ...base,
      sections: [
        { ref: null, title: "", pageStart: 1, pageEnd: 2, text: "Page de garde" },
        { ref: "2.1.3", title: "Scénarii", pageStart: 12, pageEnd: 13, text: "Le scénario…" },
        { ref: "2.4", title: "Câblage", pageStart: 14, pageEnd: 14, text: "CR1 / C2" },
      ],
    });

    expect(text).toContain("### CCTP (cctp.pdf)");
    expect(text).toContain("aaaaaaaaaaaa");
    expect(text).toContain("#### [CCTP, p. 1-2]\n\nPage de garde");
    expect(text).toContain("#### [CCTP art. 2.1.3, p. 12-13] Scénarii\n\nLe scénario…");
    expect(text).toContain("#### [CCTP art. 2.4, p. 14] Câblage");
  });

  it("dit explicitement qu'un PDF n'a rendu aucun texte", () => {
    const text = renderDocument({ ...base, sections: [] });

    expect(text).toMatch(/aucun texte extractible/);
    expect(text).toMatch(/scann/);
  });
});
