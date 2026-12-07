import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";
import { warnMissingEnv } from "./src/lib/env";
import { PERSPECTIVE_WASM_FILES } from "./src/lib/lab/perspective-assets";
import { PLAYBOOK_REDIRECTS } from "./src/lib/playbook-redirects";

warnMissingEnv();

/** Static wasm for the lab board. The bundler does not emit these on its own. */
function publishPerspectiveWasm() {
  const root = process.cwd();
  for (const file of PERSPECTIVE_WASM_FILES) {
    const destination = path.join(root, "public", file.publicPath);
    mkdirSync(path.dirname(destination), { recursive: true });
    copyFileSync(path.join(root, "node_modules", file.packagePath), destination);
  }
}

publishPerspectiveWasm();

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
  async headers() {
    return [
      {
        source: "/perspective/:file(.*).wasm",
        headers: [
          { key: "Content-Type", value: "application/wasm" },
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
    ];
  },
};

export default nextConfig;
