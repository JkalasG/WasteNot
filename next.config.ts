import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // The folder sits inside a larger workspace: keep Next from picking a parent as root.
  turbopack: { root: __dirname },
  // Native modules: loaded from node_modules, never bundled.
  serverExternalPackages: ["onnxruntime-node", "sharp"],
  // Stop `next dev` from writing AGENTS.md into the repository.
  agentRules: false,
  // No "N / Issue" badge: it sits on top of the app bar inside the phones of judge mode.
  devIndicators: false,
  // The three phones of judge mode run on *.localhost hosts (on a public server: subdomains, see src/proxy.ts).
  allowedDevOrigins: ["*.localhost"],
  // Room for one lot photo (3 MB) plus the form fields.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          // The Content-Security-Policy (who may frame the app) is set per request in src/proxy.ts:
          // on a public server it depends on JUDGE_DOMAIN, which is only known at run time.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // The camera reads voucher QR codes and the location places the business.
          { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
        ],
      },
    ];
  },
};

export default createNextIntlPlugin()(nextConfig);
