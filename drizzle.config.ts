import { existsSync, readFileSync } from "node:fs"

import { defineConfig } from "drizzle-kit"

function loadEnvFile(path: string) {
    if (!existsSync(path)) return
    for (const line of readFileSync(path, "utf8").split("\n")) {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith("#")) continue
        const eq = trimmed.indexOf("=")
        if (eq <= 0) continue
        const key = trimmed.slice(0, eq).trim()
        let value = trimmed.slice(eq + 1).trim()
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1)
        }
        if (process.env[key] === undefined) process.env[key] = value
    }
}

loadEnvFile(".env.local")
loadEnvFile(".env")

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "postgres://127.0.0.1:5432/plutox"

export default defineConfig({
    schema: "./src/db/schema.ts",
    out: "./drizzle",
    dialect: "postgresql",
    dbCredentials: { url },
})
