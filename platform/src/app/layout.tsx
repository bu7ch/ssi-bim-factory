import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, IBM_Plex_Sans, Saira_Semi_Condensed } from "next/font/google";

import { brand } from "@/config/brand";
import "./globals.css";

/**
 * Trois rôles typographiques, tirés du monde du métier :
 * — les étiquettes gravées d'un coffret, en condensé capitales ;
 * — la prose technique, qui doit tenir les diacritiques du français ;
 * — les repères et adresses, qui s'alignent en colonnes.
 */
const display = Saira_Semi_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display-src",
});

const body = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans-src",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono-src",
});

export const metadata: Metadata = {
  title: `${brand.studioShortName} — SSI BIM Factory`,
  description: brand.tagline,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body className="min-h-screen antialiased">
        <header className="arete border-b">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-6 py-4">
            <Link href="/" className="group">
              <span className="gravure block text-[1.35rem] leading-none">SSI BIM Factory</span>
              <span className="faible mt-1 block text-xs">{brand.tagline}</span>
            </Link>

            <nav className="gravure ml-auto flex gap-6 text-xs">
              <Link href="/" className="hover:text-essai">
                Tableau
              </Link>
              <Link href="/audit" className="hover:text-essai">
                Audit
              </Link>
              <Link href="/dossier" className="hover:text-essai">
                Traçabilité
              </Link>
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>

        {/* Cartouche : les mentions qui suivent le livrable, disposées comme
            au bas d'un plan. */}
        <footer className="arete mt-4 border-t">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-px px-6 sm:grid-cols-4">
            <Cellule label="Émetteur" value={brand.titleBlock.issuer} />
            <Cellule label="Discipline" value={brand.titleBlock.discipline} />
            <Cellule label="Préfixe paramètres" value={brand.sharedParameterPrefix} mono />
            <Cellule label="Configuration" value="src/config/brand.ts" mono />
          </dl>
        </footer>
      </body>
    </html>
  );
}

function Cellule({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="arete py-4 sm:border-l sm:first:border-l-0 sm:pl-4">
      <dt className="gravure faible text-[0.625rem]">{label}</dt>
      <dd className={`mt-1 text-xs ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}
