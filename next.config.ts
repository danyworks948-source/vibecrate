import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output: a self-contained server bundle for the Docker image
  // (see Dockerfile) — smaller image, no need to ship the full node_modules tree.
  output: "standalone",
  images: {
    remotePatterns: [
      // Spotify CDNs (covers + avatars)
      { protocol: "https", hostname: "i.scdn.co" },
      { protocol: "https", hostname: "*.spotifycdn.com" },
      { protocol: "https", hostname: "platform-lookaside.fbsbx.com" },
    ],
  },
};

export default nextConfig;
