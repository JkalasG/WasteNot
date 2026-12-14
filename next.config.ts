import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // The folder sits inside a larger workspace: keep Next from picking a parent as root.
  turbopack: { root: __dirname },
  // Stop `next dev` from writing AGENTS.md into the repository.
  agentRules: false,
  // Room for one lot photo (3 MB) plus the form fields.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default createNextIntlPlugin()(nextConfig);
