import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    const publicArtifactHeaders = [
      { key: "Access-Control-Allow-Origin", value: "*" },
      { key: "Access-Control-Allow-Methods", value: "GET, HEAD, OPTIONS" },
      { key: "X-Content-Type-Options", value: "nosniff" },
    ];
    return [
      { source: "/agent-manifest.json", headers: publicArtifactHeaders },
      { source: "/links.json", headers: publicArtifactHeaders },
      {
        source: "/osiris_market_intelligence.network.json",
        headers: publicArtifactHeaders,
      },
    ];
  },
};

export default nextConfig;
