import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  transpilePackages: ["@vastunord/contracts"],
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/api/studio/renders": ["./public/brand/vastunord-primary-*.svg"],
    "/api/studio/batches": ["./public/brand/vastunord-primary-*.svg"],
    "/api/guest/studio": ["./public/brand/vastunord-primary-*.svg"],
    "/api/internal/*": ["./public/brand/vastunord-primary-*.svg"],
  },
  async headers() {
    return [
      {source:"/admin/:path*",headers:[{key:"Cache-Control",value:"private, no-store"},{key:"X-Robots-Tag",value:"noindex, nofollow"}]},
      {
        source: "/fonts/inter/InterVariable-latin.e71cee25f85a.woff2",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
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
