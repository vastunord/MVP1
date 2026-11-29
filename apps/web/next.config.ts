import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  transpilePackages: ["@vastunord/contracts"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source:
          "/api/:scope(account|assets|auth|billing|projects|studio|workspaces)/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};
export default config;
