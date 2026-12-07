/**
 * Perspective's ESM build does not embed its wasm. Next.js and Vercel serve
 * these copies from `public/` so the browser worker can compile them.
 * `next.config.ts` copies the files out of `node_modules` at startup.
 * Only the wasm32 engine is published. The memory64 build is optional and
 * fails to compile in some runtimes.
 */
export const PERSPECTIVE_WASM = {
    server: "/perspective/perspective-server.wasm",
    viewer: "/perspective/perspective-viewer.wasm",
} as const

export const PERSPECTIVE_WASM_FILES = [
    {
        packagePath: "@perspective-dev/server/dist/wasm/perspective-server.wasm",
        publicPath: "perspective/perspective-server.wasm",
    },
    {
        packagePath: "@perspective-dev/viewer/dist/wasm/perspective-viewer.wasm",
        publicPath: "perspective/perspective-viewer.wasm",
    },
] as const
