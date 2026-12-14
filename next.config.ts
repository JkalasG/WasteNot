import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // The folder sits inside a larger workspace: keep Next from picking a parent as root.
  turbopack: { root: __dirname },
  // Stop `next dev` from writing AGENTS.md into the repository.
  agentRules: false,
};

export default createNextIntlPlugin()(nextConfig);
