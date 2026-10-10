import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@malique/ui", "@malique/shared-types", "@malique/shared-utils"],
};

export default nextConfig;
