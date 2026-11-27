import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@ata/api-client", "@ata/shared-types", "@ata/ui"],
};

export default nextConfig;
