import { randomUUID } from "node:crypto"

import { consentTextHash } from "@/lib/following/consent"
import { SNAPTRADE_SCOPE } from "@/lib/following/config"
import { CONSENT_VERSIONS, type ConsentKind } from "@/lib/following/copy"
import type { InstrumentQuote } from "@/lib/following/eligibility"
import { holdingWeights } from "@/lib/following/weights"
import type { StoredPosition } from "@/lib/following/publish"
import type { FollowingStore, User } from "@/lib/following/types"

export type FixturePerson = {
    id: string
    sub: string
    email: string
    displayName: string
    slug: string
    brokerName: string | null
    authorizationId: string | null
}

export const FIXTURE_PEOPLE: FixturePerson[] = [
    {
        id: "user_avery",
        sub: "mock-avery",
        email: "avery.chen@example.com",
        displayName: "Avery Chen",
        slug: "avery-chen",
        brokerName: "Example Broker",
        authorizationId: "auth_avery",
    },
    {
        id: "user_jordan",
        sub: "mock-jordan",
        email: "jordan.hale@example.com",
        displayName: "Jordan Hale",
        slug: "jordan-hale",
        brokerName: "Example Broker",
        authorizationId: "auth_jordan",
    },
    {
        id: "user_sam",
        sub: "mock-sam",
        email: "sam.okonkwo@example.com",
        displayName: "Sam Okonkwo",
        slug: "sam-okonkwo",
        brokerName: null,
        authorizationId: null,
    },
]

export const FIXTURE_QUOTES: Record<string, InstrumentQuote> = {
    AAPL: quote("AAPL", "EQUITY", 190, 50_000_000),
    MSFT: quote("MSFT", "EQUITY", 420, 20_000_000),
    NVDA: quote("NVDA", "EQUITY", 450, 40_000_000),
    AMZN: quote("AMZN", "EQUITY", 198, 30_000_000),
    JPM: quote("JPM", "EQUITY", 200, 8_000_000),
    SPY: quote("SPY", "ETF", 560, 70_000_000),
    PENNY: quote("PENNY", "EQUITY", 0.4, 10_000),
    OPT: quote("OPT", "OPTION", 3, 1_000),
}

function quote(symbol: string, quoteType: string, price: number, averageDailyVolume: number): InstrumentQuote {
    return {
        symbol,
        quoteType,
        price,
        averageDailyVolume,
        currency: "USD",
        asOf: "2026-11-01T21:00:00.000Z",
    }
}

export function fixtureQuote(symbol: string): InstrumentQuote | null {
    return FIXTURE_QUOTES[symbol] ?? null
}

type BookRow = { symbol: string; quantity: number }

export function currentBrokerBook(sub: string): BookRow[] | null {
    if (sub === "mock-avery") {
        return [
            { symbol: "MSFT", quantity: 10 },
            { symbol: "NVDA", quantity: 4 },
            { symbol: "AMZN", quantity: 2 },
            { symbol: "PENNY", quantity: 1000 },
            { symbol: "OPT", quantity: 1 },
        ]
    }
    if (sub === "mock-jordan") {
        return [
            { symbol: "JPM", quantity: 20 },
            { symbol: "SPY", quantity: 5 },
        ]
    }
    if (sub === "mock-sam") return []
    return null
}

function position(symbol: string, quantity: number, included: boolean, reason: string | null): StoredPosition {
    const price = FIXTURE_QUOTES[symbol]?.price ?? null
    return {
        symbol,
        quantity,
        unitPrice: included ? price : price,
        currency: "USD",
        included,
        withholdReason: reason,
    }
}

function daysAgo(now: Date, days: number): { asOf: string; capturedAt: string } {
    const captured = new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
    return { asOf: captured.toISOString().slice(0, 10), capturedAt: captured.toISOString() }
}

async function consent(store: FollowingStore, userId: string, kind: ConsentKind, at: string) {
    await store.saveConsent({
        id: randomUUID(),
        userId,
        kind,
        version: CONSENT_VERSIONS[kind],
        textHash: consentTextHash(kind),
        acceptedAt: at,
    })
}

export async function seedMockCatalog(store: FollowingStore, now: Date, emails: string[]): Promise<void> {
    if ((await store.countUsers()) > 0) return
    const allowed = new Set(emails)
    const people = FIXTURE_PEOPLE.filter((person) => allowed.has(person.email))
    const created = new Map<string, User>()
    for (const person of people) {
        const user: User = {
            id: person.id,
            snaptradeSub: person.sub,
            email: person.email,
            emailVerified: true,
            displayName: person.displayName,
            slug: person.slug,
            createdAt: daysAgo(now, 12).capturedAt,
        }
        await store.insertUser(user)
        created.set(person.id, user)
        await consent(store, user.id, "tester", daysAgo(now, 12).capturedAt)
        await consent(store, user.id, "snaptrade_terms", daysAgo(now, 12).capturedAt)
    }

    const avery = created.get("user_avery")
    const jordan = created.get("user_jordan")
    const sam = created.get("user_sam")

    if (avery) {
        await consent(store, avery.id, "leader", daysAgo(now, 10).capturedAt)
        await store.saveGrant({
            userId: avery.id,
            accessToken: "mock:mock-avery",
            refreshToken: "mock-refresh:mock-avery",
            expiresAt: null,
            scope: SNAPTRADE_SCOPE,
            updatedAt: now.toISOString(),
        })
        await store.upsertConnection({
            id: "conn_avery",
            userId: avery.id,
            brokerName: "Example Broker",
            authorizationId: "auth_avery",
            accessMode: "read",
            status: "connected",
            updatedAt: now.toISOString(),
        })
        const older = daysAgo(now, 3)
        const newer = daysAgo(now, 2)
        const olderPositions = [
            position("AAPL", 10, true, null),
            position("MSFT", 10, true, null),
            position("PENNY", 1000, false, "volume"),
        ]
        const newerPositions = [
            position("MSFT", 10, true, null),
            position("NVDA", 4, true, null),
            position("PENNY", 1000, false, "volume"),
        ]
        await store.upsertSnapshot({ userId: avery.id, ...older, positions: olderPositions })
        const written = await store.upsertSnapshot({ userId: avery.id, ...newer, positions: newerPositions })
        const olderWeights = holdingWeights(
            olderPositions.filter((row) => row.included).map((row) => ({ symbol: row.symbol, quantity: row.quantity, unitPrice: row.unitPrice as number }))
        )
        const newerWeights = holdingWeights(
            newerPositions.filter((row) => row.included).map((row) => ({ symbol: row.symbol, quantity: row.quantity, unitPrice: row.unitPrice as number }))
        )
        const aapl = olderWeights.find((row) => row.symbol === "AAPL")
        const nvda = newerWeights.find((row) => row.symbol === "NVDA")
        if (aapl) {
            await store.insertChange({
                leaderId: avery.id,
                symbol: "AAPL",
                kind: "close",
                weightPct: aapl.weightPct,
                asOf: newer.asOf,
                capturedAt: written.capturedAt,
            })
        }
        if (nvda) {
            await store.insertChange({
                leaderId: avery.id,
                symbol: "NVDA",
                kind: "open",
                weightPct: nvda.weightPct,
                asOf: newer.asOf,
                capturedAt: written.capturedAt,
            })
        }
    }

    if (jordan) {
        await consent(store, jordan.id, "leader", daysAgo(now, 10).capturedAt)
        await store.saveGrant({
            userId: jordan.id,
            accessToken: "mock:mock-jordan",
            refreshToken: "mock-refresh:mock-jordan",
            expiresAt: null,
            scope: SNAPTRADE_SCOPE,
            updatedAt: now.toISOString(),
        })
        await store.upsertConnection({
            id: "conn_jordan",
            userId: jordan.id,
            brokerName: "Example Broker",
            authorizationId: "auth_jordan",
            accessMode: "read",
            status: "connected",
            updatedAt: now.toISOString(),
        })
        const positions = [position("JPM", 20, true, null), position("SPY", 5, true, null)]
        await store.upsertSnapshot({ userId: jordan.id, ...daysAgo(now, 3), positions })
        await store.upsertSnapshot({ userId: jordan.id, ...daysAgo(now, 2), positions })
    }

    if (sam && avery) {
        await store.follow(sam.id, avery.id, daysAgo(now, 4).capturedAt)
    }
}
