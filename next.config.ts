import type { NextConfig } from "next";
import { warnMissingEnv } from "./src/lib/env";
import { PLAYBOOK_REDIRECTS } from "./src/lib/playbook-redirects";

warnMissingEnv();

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg"],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  async redirects() {
    return [...PLAYBOOK_REDIRECTS];
  },
};

export default nextConfig;
