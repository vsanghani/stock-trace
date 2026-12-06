import { NextResponse } from "next/server"

import { followingEnabled } from "@/lib/following/config"
import { STRINGS } from "@/lib/following/copy"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/** Runtime nav flag. Returns no holdings and no account data. */
export function GET() {
    if (!followingEnabled()) return NextResponse.json({ link: null })
    return NextResponse.json({ link: { href: "/following", label: STRINGS.navLabel } })
}
