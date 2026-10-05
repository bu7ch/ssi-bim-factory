import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/**
 * Les modules de `src/lib/` importent `server-only`, dont le point d'entrée
 * par défaut lève à l'import : seule la condition `react-server` résout vers
 * le module vide. Elle est donc déclarée ici, sinon tout test qui touche à la
 * couche serveur échouerait au chargement.
 */
const conditions = ["react-server", "node", "import", "default"];
const alias = { "@": fileURLToPath(new URL("./src", import.meta.url)) };

export default defineConfig({
  resolve: { alias, conditions },
  ssr: { resolve: { conditions } },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
