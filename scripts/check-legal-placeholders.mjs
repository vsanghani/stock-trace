import { readFileSync } from "node:fs"

const src = readFileSync(new URL("../src/lib/following/copy.ts", import.meta.url), "utf8")
const start = src.indexOf("export const STRINGS")
const end = src.indexOf("} as const", start)
const body = src.slice(start, end)
const re = /(?:^|\n)\s*(\w+):\s*\n?\s*"([^"]*)"/g
let failed = false
let match
while ((match = re.exec(body))) {
    const found = match[2].match(/\[[^\]\n]+\]/g)
    if (!found) continue
    failed = true
    console.error(`${match[1]}: ${found.join(", ")}`)
}

if (failed) {
    console.error("User-facing placeholders are still present. Do not enable Following with real SnapTrade keys.")
    process.exit(1)
}

console.log("No user-facing placeholders.")
