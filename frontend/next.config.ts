import type { NextConfig } from "next";

const API_URL = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  // Only the Docker image needs the self-contained server.
  output: process.env.DOCKER_BUILD ? "standalone" : undefined,
  allowedDevOrigins: ["192.168.1.103"],
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"] },
    },
  },
  // Readers' phones cannot reach the API's own address, so the browser posts
  // to this site and Next.js forwards it.
  async rewrites() {
    return [
      { source: "/api/contact", destination: `${API_URL}/api/contact` },
      { source: "/api/articles/:id(\\d+)/view", destination: `${API_URL}/api/articles/:id/view` },
    ];
  },
};

export default nextConfig;
