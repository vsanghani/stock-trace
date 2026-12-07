import { NextResponse } from "next/server"

import { followingEnabled, minAvgDollarVolume } from "@/lib/following/config"
import { cronAuthorized } from "@/lib/following/cron-auth"
import { getBroker, getPrices, getStore } from "@/lib/following/runtime"
import { runDailySync } from "@/lib/following/sync"
import { FollowingStorageError } from "@/lib/following/types"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
    if (!followingEnabled()) {
        return NextResponse.json({ error: "off" }, { status: 404 })
    }
    if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
        return NextResponse.json({ error: "unauthorized" }, { status: 401 })
    }
    try {
        const result = await runDailySync({
            store: await getStore(),
            broker: await getBroker(),
            prices: getPrices(),
            now: new Date(),
            minDollarVolume: minAvgDollarVolume(),
        })
        return NextResponse.json({ ok: true, ...result })
    } catch (error) {
        if (error instanceof FollowingStorageError) {
            return NextResponse.json({ error: "storage" }, { status: 503 })
        }
        console.error("[plutox] following sync failed")
        return NextResponse.json({ error: "sync failed" }, { status: 500 })
    }
}
