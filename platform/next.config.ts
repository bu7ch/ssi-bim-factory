import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The platform reads project data from the parent directory (clients/, .claude/agents/).
  // Tracing that root keeps standalone builds aware of those files.
  outputFileTracingRoot: process.cwd(),
  typedRoutes: true,
};

export default nextConfig;
