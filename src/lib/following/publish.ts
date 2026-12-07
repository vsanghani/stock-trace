import { PUBLISH_DELAY_MS } from "@/lib/following/config"
import { holdingWeights, type WeightRow } from "@/lib/following/weights"

export type StoredPosition = {
    symbol: string
    quantity: number
    unitPrice: number | null
    currency: string
    included: boolean
    withholdReason: string | null
}

export type StoredSnapshot = {
    id: string
    userId: string
    asOf: string
    capturedAt: string
    positions: StoredPosition[]
}

export type StoredChange = {
    id: string
    leaderId: string
    symbol: string
    kind: "open" | "close"
    weightPct: number
    asOf: string
    capturedAt: string
}

export function isAtLeast24HoursOld(capturedAt: string, now: Date): boolean {
    const time = new Date(capturedAt).getTime()
    if (!Number.isFinite(time)) return false
    return now.getTime() - time >= PUBLISH_DELAY_MS
}

export function publishedSnapshots<T extends { capturedAt: string }>(rows: T[], now: Date): T[] {
    return rows
        .filter((row) => isAtLeast24HoursOld(row.capturedAt, now))
        .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
}

export function toPublicHoldings(positions: StoredPosition[]): WeightRow[] {
    return holdingWeights(
        positions
            .filter((position) => position.included && position.unitPrice != null && position.unitPrice > 0)
            .map((position) => ({
                symbol: position.symbol,
                quantity: position.quantity,
                unitPrice: position.unitPrice as number,
            }))
    )
}

export function latestPublished(snapshots: StoredSnapshot[], now: Date): StoredSnapshot | null {
    const visible = publishedSnapshots(snapshots, now)
    return visible.length > 0 ? visible[visible.length - 1] : null
}

export function visibleChanges(changes: StoredChange[], now: Date, since: string | null): StoredChange[] {
    return publishedSnapshots(changes, now)
        .filter((change) => (since == null ? true : new Date(change.capturedAt).getTime() >= new Date(since).getTime()))
        .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt) || a.symbol.localeCompare(b.symbol))
}

export function directoryOrder<T extends { displayName: string; slug: string }>(rows: T[]): T[] {
    return [...rows].sort(
        (a, b) => a.displayName.localeCompare(b.displayName, "en", { sensitivity: "base" }) || a.slug.localeCompare(b.slug)
    )
}

const PUBLIC_HOLDING_KEYS = ["symbol", "weightPct"] as const

export function publicHoldingKeys(rows: WeightRow[]): string[] {
    const keys = new Set<string>()
    for (const row of rows) {
        for (const key of Object.keys(row)) keys.add(key)
    }
    return [...keys].sort()
}

export { PUBLIC_HOLDING_KEYS }
