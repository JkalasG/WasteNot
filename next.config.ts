import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The folder sits inside a larger workspace: keep Next from picking a parent as root.
  turbopack: { root: __dirname },
};

export default nextConfig;
