import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // The folder sits inside a larger workspace: keep Next from picking a parent as root.
  turbopack: { root: __dirname },
  // Native modules: loaded from node_modules, never bundled.
  serverExternalPackages: ["onnxruntime-node", "sharp"],
  // Stop `next dev` from writing AGENTS.md into the repository.
  agentRules: false,
  // Room for one lot photo (3 MB) plus the form fields.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Nobody needs to show this app inside another page.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // The camera reads voucher QR codes and the location places the business.
          { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
        ],
      },
    ];
  },
};

export default createNextIntlPlugin()(nextConfig);
