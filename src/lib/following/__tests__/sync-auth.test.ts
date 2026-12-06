import { generateKeyPair, exportJWK, SignJWT } from "jose"
import { createLocalJWKSet } from "jose"
import { afterEach, describe, expect, it } from "vitest"

import { recordConsent, establishSession } from "@/lib/following/auth"
import { verifySnapTradeIdToken } from "@/lib/following/oidc"
import { cronAuthorized } from "@/lib/following/cron-auth"
import { MemoryFollowingStore } from "@/lib/following/memory-store"
import { seedMockCatalog } from "@/lib/following/fixtures"
import { FixturePriceSource } from "@/lib/following/prices"
import { syncLeader } from "@/lib/following/sync"
import { latestPublished, toPublicHoldings } from "@/lib/following/publish"
import type { BrokerClient, BrokerFetch } from "@/lib/following/brokers"
import { SNAPTRADE_SCOPE } from "@/lib/following/config"

const NOW = new Date("2026-12-06T22:15:00.000Z")
const EMAILS = ["avery.chen@example.com", "jordan.hale@example.com", "sam.okonkwo@example.com"]

function sequenceBroker(books: { symbol: string; quantity: number }[][]): BrokerClient {
    let index = 0
    return {
        mode: "mock",
        authorizationUrl: () => "/following/sign-in",
        exchangeCode: async () => {
            throw new Error("unused")
        },
        refresh: async () => ({ ok: false, kind: "transient" }),
        connectionPortalUrl: async () => "/following/connect/return",
        fetchHoldings: async (): Promise<BrokerFetch> => {
            const positions = books[Math.min(index, books.length - 1)]
            index += 1
            if (!positions) return { ok: false, reason: "missing" }
            return {
                ok: true,
                accounts: [{ id: "acct", brokerName: "Example Broker", authorizationId: "auth" }],
                positions,
            }
        },
    }
}

async function seeded() {
    const store = new MemoryFollowingStore()
    await seedMockCatalog(store, NOW, EMAILS)
    return store
}

describe("daily sync", () => {
    it("writes a fresh snapshot that readers cannot see yet", async () => {
        const store = await seeded()
        const user = await store.getUser("user_avery")
        if (!user) throw new Error("missing fixture user")
        const first = await syncLeader({
            store,
            broker: sequenceBroker([[{ symbol: "MSFT", quantity: 10 }, { symbol: "NVDA", quantity: 4 }, { symbol: "AMZN", quantity: 2 }]]),
            prices: new FixturePriceSource(),
            user,
            now: NOW,
            minDollarVolume: 1_000_000,
        })
        expect(first.wrote).toBe(true)
        expect(first.changes).toBe(1)
        const second = await syncLeader({
            store,
            broker: sequenceBroker([[{ symbol: "MSFT", quantity: 10 }, { symbol: "NVDA", quantity: 4 }, { symbol: "AMZN", quantity: 2 }]]),
            prices: new FixturePriceSource(),
            user,
            now: new Date(NOW.getTime() + 60_000),
            minDollarVolume: 1_000_000,
        })
        expect(second.changes).toBe(0)
        const published = await store.listPublishedSnapshots(user.id, NOW)
        const latest = latestPublished(published, NOW)
        expect(toPublicHoldings(latest?.positions ?? []).map((row) => row.symbol)).toEqual(["MSFT", "NVDA"])
        const visibleChanges = await store.listPublishedChanges([user.id], NOW)
        expect(visibleChanges.some((change) => change.symbol === "AMZN")).toBe(false)
    })

    it("does not close holdings when the brokerage response is missing", async () => {
        const store = await seeded()
        const user = await store.getUser("user_avery")
        if (!user) throw new Error("missing fixture user")
        const before = await store.listSnapshotsForSync(user.id)
        const result = await syncLeader({
            store,
            broker: sequenceBroker([null as never]),
            prices: new FixturePriceSource(),
            user,
            now: NOW,
            minDollarVolume: 1_000_000,
        })
        expect(result.skipped).toBe("missing")
        expect(await store.listSnapshotsForSync(user.id)).toHaveLength(before.length)
    })

    it("does not alert when a thin name leaves the book", async () => {
        const store = new MemoryFollowingStore()
        await store.insertUser({
            id: "user_thin",
            snaptradeSub: "mock-thin",
            email: "thin@example.com",
            emailVerified: true,
            displayName: "Thin Example",
            slug: "thin-example",
            createdAt: "2026-11-01T00:00:00.000Z",
        })
        await store.saveGrant({
            userId: "user_thin",
            accessToken: "token",
            refreshToken: "refresh",
            expiresAt: null,
            scope: SNAPTRADE_SCOPE,
            updatedAt: NOW.toISOString(),
        })
        await store.upsertConnection({
            id: "conn",
            userId: "user_thin",
            brokerName: "Example Broker",
            authorizationId: "auth",
            accessMode: "read",
            status: "connected",
            updatedAt: NOW.toISOString(),
        })
        await store.upsertSnapshot({
            userId: "user_thin",
            asOf: "2026-12-04",
            capturedAt: "2026-12-04T22:15:00.000Z",
            positions: [
                { symbol: "AAPL", quantity: 1, unitPrice: 190, currency: "USD", included: true, withholdReason: null },
                { symbol: "PENNY", quantity: 1000, unitPrice: 0.4, currency: "USD", included: false, withholdReason: "volume" },
            ],
        })
        const result = await syncLeader({
            store,
            broker: sequenceBroker([[{ symbol: "AAPL", quantity: 1 }]]),
            prices: new FixturePriceSource(),
            user: (await store.getUser("user_thin"))!,
            now: NOW,
            minDollarVolume: 1_000_000,
        })
        expect(result.changes).toBe(0)
    })

    it("records a split without an open or a close", async () => {
        const store = new MemoryFollowingStore()
        await store.insertUser({
            id: "user_split",
            snaptradeSub: "mock-split",
            email: "split@example.com",
            emailVerified: true,
            displayName: "Split Example",
            slug: "split-example",
            createdAt: "2026-11-01T00:00:00.000Z",
        })
        await store.saveGrant({
            userId: "user_split",
            accessToken: "token",
            refreshToken: "refresh",
            expiresAt: null,
            scope: SNAPTRADE_SCOPE,
            updatedAt: NOW.toISOString(),
        })
        await store.upsertConnection({
            id: "conn",
            userId: "user_split",
            brokerName: "Example Broker",
            authorizationId: "auth",
            accessMode: "read",
            status: "connected",
            updatedAt: NOW.toISOString(),
        })
        await store.upsertSnapshot({
            userId: "user_split",
            asOf: "2026-12-04",
            capturedAt: "2026-12-04T22:15:00.000Z",
            positions: [{ symbol: "NVDA", quantity: 10, unitPrice: 900, currency: "USD", included: true, withholdReason: null }],
        })
        const prices: FixturePriceSource = new FixturePriceSource()
        const original = prices.lookup.bind(prices)
        prices.lookup = async (symbol: string) => {
            const quote = await original(symbol)
            if (!quote || symbol !== "NVDA") return quote
            return { ...quote, price: 450 }
        }
        const result = await syncLeader({
            store,
            broker: sequenceBroker([[{ symbol: "NVDA", quantity: 20 }]]),
            prices,
            user: (await store.getUser("user_split"))!,
            now: NOW,
            minDollarVolume: 1_000_000,
        })
        expect(result.changes).toBe(0)
    })
})

describe("consent and sessions", () => {
    it("refuses an unticked checkbox and keeps the first acceptance time", async () => {
        const store = new MemoryFollowingStore()
        const denied = await recordConsent({
            store,
            userId: "user_sam",
            kind: "tester",
            accepted: false,
            at: NOW.toISOString(),
        })
        expect(denied).toEqual({ ok: false, error: "unchecked" })
        expect(await store.getConsent("user_sam", "tester", "2026-12-08-1")).toBeNull()
        await store.insertUser({
            id: "user_sam",
            snaptradeSub: "mock-sam",
            email: "sam.okonkwo@example.com",
            emailVerified: true,
            displayName: "Sam Okonkwo",
            slug: "sam-okonkwo",
            createdAt: NOW.toISOString(),
        })
        const saved = await recordConsent({
            store,
            userId: "user_sam",
            kind: "tester",
            accepted: true,
            at: "2026-12-01T00:00:00.000Z",
        })
        expect(saved).toEqual({ ok: true, acceptedAt: "2026-12-01T00:00:00.000Z" })
        const again = await recordConsent({
            store,
            userId: "user_sam",
            kind: "tester",
            accepted: true,
            at: "2026-12-06T00:00:00.000Z",
        })
        expect(again).toEqual({ ok: true, acceptedAt: "2026-12-01T00:00:00.000Z" })
    })

    it("allows only allowlisted verified people and stops at 5", async () => {
        const store = new MemoryFollowingStore()
        const denied = await establishSession({
            store,
            email: "stranger@example.com",
            emailVerified: true,
            sub: "stranger",
            displayName: "Stranger",
            allowlist: ["sam.okonkwo@example.com"],
            now: NOW,
        })
        expect(denied).toEqual({ ok: false, error: "denied" })
        const unverified = await establishSession({
            store,
            email: "sam.okonkwo@example.com",
            emailVerified: false,
            sub: "mock-sam",
            displayName: "Sam Okonkwo",
            allowlist: ["sam.okonkwo@example.com"],
            now: NOW,
        })
        expect(unverified).toEqual({ ok: false, error: "unverified" })
        for (let index = 0; index < 5; index += 1) {
            const email = `tester${index}@example.com`
            const created = await establishSession({
                store,
                email,
                emailVerified: true,
                sub: `sub-${index}`,
                displayName: `Tester ${index}`,
                allowlist: [email],
                now: NOW,
            })
            expect(created.ok).toBe(true)
        }
        const capped = await establishSession({
            store,
            email: "extra@example.com",
            emailVerified: true,
            sub: "extra",
            displayName: "Extra",
            allowlist: ["extra@example.com"],
            now: NOW,
        })
        expect(capped).toEqual({ ok: false, error: "cap" })
    })

    it("does not publish an email address as a display name", async () => {
        const store = new MemoryFollowingStore()
        const session = await establishSession({
            store,
            email: "sam.okonkwo@example.com",
            emailVerified: true,
            sub: "mock-sam",
            displayName: "sam.okonkwo@example.com",
            allowlist: ["sam.okonkwo@example.com"],
            now: NOW,
        })
        expect(session.ok).toBe(true)
        if (!session.ok) return
        expect(session.user.displayName).toBe("")
        expect(session.user.displayName).not.toContain("@")
        expect(session.user.slug).not.toContain("example.com")
    })
})

describe("oidc checks", () => {
    afterEach(() => {
        // no globals
    })

    it("accepts a signed SnapTrade id token and rejects a bad nonce", async () => {
        const { publicKey, privateKey } = await generateKeyPair("RS256")
        const jwk = await exportJWK(publicKey)
        jwk.kid = "test-key"
        const jwks = createLocalJWKSet({ keys: [jwk] })
        const token = await new SignJWT({
            nonce: "nonce-1",
            email: "sam.okonkwo@example.com",
            email_verified: true,
            name: "Sam Okonkwo",
        })
            .setProtectedHeader({ alg: "RS256", kid: "test-key" })
            .setIssuer("https://api.snaptrade.com")
            .setAudience("client-id")
            .setSubject("sub-sam")
            .setIssuedAt()
            .setExpirationTime("2m")
            .sign(privateKey)
        const claims = await verifySnapTradeIdToken(token, { audience: "client-id", nonce: "nonce-1", jwks })
        expect(claims).toMatchObject({ sub: "sub-sam", email: "sam.okonkwo@example.com", emailVerified: true, name: "Sam Okonkwo" })
        const nameless = await new SignJWT({
            nonce: "nonce-1",
            email: "sam.okonkwo@example.com",
            email_verified: true,
        })
            .setProtectedHeader({ alg: "RS256", kid: "test-key" })
            .setIssuer("https://api.snaptrade.com")
            .setAudience("client-id")
            .setSubject("sub-sam")
            .setIssuedAt()
            .setExpirationTime("2m")
            .sign(privateKey)
        const withoutName = await verifySnapTradeIdToken(nameless, { audience: "client-id", nonce: "nonce-1", jwks })
        expect(withoutName.name).toBe("")
        expect(withoutName.name).not.toContain("@")
        await expect(verifySnapTradeIdToken(token, { audience: "client-id", nonce: "other", jwks })).rejects.toThrow(/nonce/)
    })
})

describe("cron auth", () => {
    it("fails closed without the exact bearer secret", () => {
        expect(cronAuthorized(null, "secret")).toBe(false)
        expect(cronAuthorized("Bearer secret", undefined)).toBe(false)
        expect(cronAuthorized("Bearer wrong", "secret")).toBe(false)
        expect(cronAuthorized("Bearer secret", "secret")).toBe(true)
    })
})
