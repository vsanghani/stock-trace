import { randomUUID } from "node:crypto"

import { classifyInstrument, normalizeSymbol, type InstrumentQuote } from "@/lib/following/eligibility"
import { diffHoldings, type DiffRow } from "@/lib/following/diff"
import { holdingWeights } from "@/lib/following/weights"
import type { StoredPosition, StoredSnapshot } from "@/lib/following/publish"
import type { BrokerClient } from "@/lib/following/brokers"
import type { PriceSource } from "@/lib/following/prices"
import type { FollowingStore, User } from "@/lib/following/types"

export type SyncLeaderResult = {
    wrote: boolean
    changes: number
    skipped?: string
}

function asOfDate(now: Date): string {
    return now.toISOString().slice(0, 10)
}

function toDiffRow(position: StoredPosition): DiffRow {
    return {
        symbol: position.symbol,
        quantity: position.quantity,
        unitPrice: position.unitPrice,
        included: position.included,
    }
}

function weightFor(positions: StoredPosition[], symbol: string): number | null {
    const rows = holdingWeights(
        positions
            .filter((position) => position.included && position.unitPrice != null)
            .map((position) => ({
                symbol: position.symbol,
                quantity: position.quantity,
                unitPrice: position.unitPrice as number,
            }))
    )
    return rows.find((row) => row.symbol === symbol)?.weightPct ?? null
}

export async function syncLeader(options: {
    store: FollowingStore
    broker: BrokerClient
    prices: PriceSource
    user: User
    now: Date
    minDollarVolume: number
}): Promise<SyncLeaderResult> {
    const { store, broker, prices, user, now, minDollarVolume } = options
    const grant = await store.getGrant(user.id)
    if (!grant) return { wrote: false, changes: 0, skipped: "no grant" }

    let accessToken = grant.accessToken
    if (grant.expiresAt && new Date(grant.expiresAt).getTime() <= now.getTime() + 60_000) {
        const refreshed = await broker.refresh(grant.refreshToken)
        if (!refreshed.ok) {
            if (refreshed.kind === "invalid") await store.clearGrant(user.id)
            return { wrote: false, changes: 0, skipped: "refresh failed" }
        }
        accessToken = refreshed.accessToken
        await store.saveGrant({
            userId: user.id,
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken,
            expiresAt: new Date(now.getTime() + refreshed.expiresIn * 1000).toISOString(),
            scope: refreshed.scope,
            updatedAt: now.toISOString(),
        })
    }

    const fetched = await broker.fetchHoldings(accessToken)
    if (!fetched.ok) {
        if (fetched.reason === "error") {
            const connections = await store.listConnections(user.id)
            for (const connection of connections) {
                await store.upsertConnection({ ...connection, status: "error", updatedAt: now.toISOString() })
            }
        }
        return { wrote: false, changes: 0, skipped: fetched.reason }
    }

    if (fetched.accounts.length === 0) {
        return { wrote: false, changes: 0, skipped: "no brokerage" }
    }

    for (const account of fetched.accounts) {
        await store.upsertConnection({
            id: randomUUID(),
            userId: user.id,
            brokerName: account.brokerName,
            authorizationId: account.authorizationId,
            accessMode: "read",
            status: "connected",
            updatedAt: now.toISOString(),
        })
    }

    const aggregated = new Map<string, number>()
    for (const position of fetched.positions) {
        const symbol = normalizeSymbol(position.symbol)
        if (!symbol || !Number.isFinite(position.quantity) || position.quantity <= 0) continue
        aggregated.set(symbol, (aggregated.get(symbol) ?? 0) + position.quantity)
    }
    const symbols = [...aggregated.keys()]
    const quotes = new Map<string, InstrumentQuote | null>()
    await Promise.all(
        symbols.map(async (symbol) => {
            quotes.set(symbol, await prices.lookup(symbol))
        })
    )

    const positions: StoredPosition[] = []
    let quoted = 0
    for (const symbol of symbols) {
        const quote = quotes.get(symbol) ?? null
        const decision = classifyInstrument(quote, minDollarVolume)
        if (decision.ok) quoted += 1
        positions.push({
            symbol,
            quantity: aggregated.get(symbol) as number,
            unitPrice: quote && quote.price > 0 ? quote.price : null,
            currency: quote?.currency ?? "USD",
            included: decision.ok,
            withholdReason: decision.ok ? null : decision.reason,
        })
    }

    if (symbols.length > 0 && quoted === 0) {
        return { wrote: false, changes: 0, skipped: "prices unavailable" }
    }

    const asOf = asOfDate(now)
    const history = await store.listSnapshotsForSync(user.id)
    const previous = [...history].reverse().find((snapshot) => snapshot.asOf < asOf) ?? null
    const saved = await store.upsertSnapshot({
        userId: user.id,
        asOf,
        capturedAt: now.toISOString(),
        positions,
    })

    const diff = diffHoldings(previous ? previous.positions.map(toDiffRow) : [], positions.map(toDiffRow))
    if (!diff.ok || !previous) return { wrote: true, changes: 0 }

    let changes = 0
    for (const change of diff.changes) {
        if (change.kind === "split") continue
        const weightPct =
            change.kind === "open" ? weightFor(positions, change.symbol) : weightFor(previous.positions, change.symbol)
        if (weightPct == null) continue
        const inserted = await store.insertChange({
            leaderId: user.id,
            symbol: change.symbol,
            kind: change.kind,
            weightPct,
            asOf,
            capturedAt: saved.capturedAt,
        })
        if (inserted) changes += 1
    }
    return { wrote: true, changes }
}

export async function runDailySync(options: {
    store: FollowingStore
    broker: BrokerClient
    prices: PriceSource
    now: Date
    minDollarVolume: number
}): Promise<{ snapshotsWritten: number; changesRecorded: number; skipped: number }> {
    const leaders = await options.store.listConnectedUsers()
    let snapshotsWritten = 0
    let changesRecorded = 0
    let skipped = 0
    for (const user of leaders) {
        const result = await syncLeader({ ...options, user })
        if (result.skipped) {
            skipped += 1
            console.info(`[plutox] following sync skipped ${user.id} (${result.skipped})`)
            continue
        }
        if (result.wrote) snapshotsWritten += 1
        changesRecorded += result.changes
    }
    await options.store.recordSyncRun({
        id: randomUUID(),
        startedAt: options.now.toISOString(),
        finishedAt: new Date().toISOString(),
        snapshotsWritten,
        changesRecorded,
        skipped,
    })
    return { snapshotsWritten, changesRecorded, skipped }
}

export function previousSnapshot(history: StoredSnapshot[], asOf: string): StoredSnapshot | null {
    return [...history].reverse().find((snapshot) => snapshot.asOf < asOf) ?? null
}
