import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    // Type errors now fail the build — all existing errors were fixed.
    ignoreBuildErrors: false,
  },
  reactStrictMode: false,
};

export default nextConfig;
