import { attachDatabasePool } from "@vercel/functions"
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres"
import { Pool } from "pg"

import * as schema from "@/db/schema"
import { databaseUrl } from "@/lib/following/config"

let pool: Pool | null = null
let database: NodePgDatabase<typeof schema> | null = null

export function getDb(): NodePgDatabase<typeof schema> {
    const url = databaseUrl()
    if (!url) throw new Error("DATABASE_URL is not set")
    if (!database || !pool) {
        pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 5_000 })
        attachDatabasePool(pool)
        database = drizzle(pool, { schema })
    }
    return database
}
