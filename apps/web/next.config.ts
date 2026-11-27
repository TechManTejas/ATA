import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@ata/api-client", "@ata/shared-types", "@ata/ui"],
};

export default nextConfig;
