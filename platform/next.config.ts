import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The platform reads project data from the parent directory (clients/, .claude/agents/).
  // Tracing that root keeps standalone builds aware of those files.
  outputFileTracingRoot: process.cwd(),
  typedRoutes: true,
  // unpdf loads its pdf.js build through a dynamic import at first use; left to
  // Node rather than the bundler, it resolves the same way as under vitest.
  serverExternalPackages: ["unpdf"],
};

export default nextConfig;
