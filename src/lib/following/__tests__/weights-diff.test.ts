import { describe, expect, it } from "vitest"

import { BROKER_CONNECTION_TYPE, PUBLISH_DELAY_MS, SNAPTRADE_SCOPE, allowlist, minAvgDollarVolume } from "@/lib/following/config"
import { diffHoldings } from "@/lib/following/diff"
import { classifyInstrument, instrumentFromQuote, type InstrumentQuote } from "@/lib/following/eligibility"
import { formatWeight, positionChangeSentence } from "@/lib/following/format"
import { isAtLeast24HoursOld, publishedSnapshots, toPublicHoldings, directoryOrder } from "@/lib/following/publish"
import { holdingWeights } from "@/lib/following/weights"
import { positionsFromPayload, portalBody } from "@/lib/following/brokers"

describe("holding weights", () => {
    it("uses quantity times our price, not an equal split of quantity", () => {
        const rows = holdingWeights([
            { symbol: "MSFT", quantity: 10, unitPrice: 420 },
            { symbol: "NVDA", quantity: 4, unitPrice: 450 },
        ])
        expect(rows).toEqual([
            { symbol: "MSFT", weightPct: 70 },
            { symbol: "NVDA", weightPct: 30 },
        ])
        expect(rows.reduce((sum, row) => sum + row.weightPct, 0)).toBe(100)
    })

    it("rounds so the published weights add to 100", () => {
        const rows = holdingWeights([
            { symbol: "A", quantity: 1, unitPrice: 1 },
            { symbol: "B", quantity: 1, unitPrice: 1 },
            { symbol: "C", quantity: 1, unitPrice: 1 },
        ])
        expect(rows.reduce((sum, row) => sum + row.weightPct, 0)).toBe(100)
        expect(rows.every((row) => row.weightPct === 33.33 || row.weightPct === 33.34)).toBe(true)
    })

    it("drops non-positive prices and quantities", () => {
        expect(holdingWeights([{ symbol: "AAPL", quantity: 0, unitPrice: 10 }])).toEqual([])
        expect(holdingWeights([{ symbol: "AAPL", quantity: 1, unitPrice: 0 }])).toEqual([])
    })
})

describe("eligibility", () => {
    const base: InstrumentQuote = {
        symbol: "AAPL",
        quoteType: "EQUITY",
        price: 100,
        averageDailyVolume: 20_000,
        currency: "USD",
        asOf: "2026-12-01T00:00:00.000Z",
    }

    it("keeps liquid equities and ETFs", () => {
        expect(classifyInstrument(base, 1_000_000).ok).toBe(true)
        expect(classifyInstrument({ ...base, symbol: "SPY", quoteType: "ETF" }, 1_000_000).ok).toBe(true)
    })

    it("withholds options, crypto, thin names, other currencies, and missing quotes", () => {
        expect(classifyInstrument({ ...base, quoteType: "OPTION" }, 1).ok).toBe(false)
        expect(classifyInstrument({ ...base, quoteType: "CRYPTOCURRENCY" }, 1).ok).toBe(false)
        expect(classifyInstrument({ ...base, averageDailyVolume: 10 }, 1_000_000)).toMatchObject({ ok: false, reason: "volume" })
        expect(classifyInstrument({ ...base, currency: "CAD" }, 1)).toMatchObject({ ok: false, reason: "currency" })
        expect(classifyInstrument(null, 1)).toMatchObject({ ok: false, reason: "missing" })
    })

    it("reads a Yahoo-shaped quote the same way as the spot route", () => {
        const parsed = instrumentFromQuote(
            "aapl",
            {
                symbol: "AAPL",
                quoteType: "EQUITY",
                regularMarketPrice: 190,
                averageDailyVolume: 50_000_000,
                currency: "USD",
                regularMarketTime: new Date("2026-12-01T21:00:00.000Z"),
            },
            new Date("2026-12-02T00:00:00.000Z")
        )
        expect(parsed?.price).toBe(190)
        expect(parsed?.quoteType).toBe("EQUITY")
        expect(parsed?.asOf).toBe("2026-12-01T21:00:00.000Z")
    })
})

describe("snapshot diff", () => {
    const row = (symbol: string, quantity: number, unitPrice: number | null, included = true) => ({
        symbol,
        quantity,
        unitPrice,
        included,
    })

    it("reports an open and a close", () => {
        const result = diffHoldings([row("AAPL", 10, 190), row("MSFT", 10, 420)], [row("MSFT", 10, 420), row("NVDA", 4, 450)])
        expect(result).toEqual({
            ok: true,
            changes: [
                { kind: "close", symbol: "AAPL" },
                { kind: "open", symbol: "NVDA" },
            ],
        })
    })

    it("treats a 2-for-1 split as a split, not a new position", () => {
        const result = diffHoldings([row("NVDA", 10, 900)], [row("NVDA", 20, 450)])
        expect(result).toEqual({ ok: true, changes: [{ kind: "split", symbol: "NVDA", factor: 2 }] })
    })

    it("does not treat a larger holding at a similar price as a split or an open", () => {
        const result = diffHoldings([row("AAPL", 10, 190)], [row("AAPL", 20, 188)])
        expect(result).toEqual({ ok: true, changes: [] })
    })

    it("does not close a symbol that is still held but withheld", () => {
        const result = diffHoldings(
            [row("AAPL", 10, 190), row("PENNY", 1000, 0.4, false)],
            [row("AAPL", 10, 190), row("PENNY", 1000, null, false)]
        )
        expect(result).toEqual({ ok: true, changes: [] })
    })

    it("does not open a symbol that fails the inclusion rules", () => {
        const result = diffHoldings([row("AAPL", 10, 190)], [row("AAPL", 10, 190), row("OPT", 1, 3, false)])
        expect(result).toEqual({ ok: true, changes: [] })
    })

    it("refuses to diff when a snapshot is missing", () => {
        expect(diffHoldings(null, [row("AAPL", 1, 1)])).toEqual({ ok: false, reason: "missing" })
    })
})

describe("24 hour publication", () => {
    const captured = "2026-12-01T22:15:00.000Z"

    it("hides a snapshot until it is at least 24 hours old", () => {
        const start = new Date(captured).getTime()
        expect(isAtLeast24HoursOld(captured, new Date(start + PUBLISH_DELAY_MS - 1))).toBe(false)
        expect(isAtLeast24HoursOld(captured, new Date(start + PUBLISH_DELAY_MS))).toBe(true)
    })

    it("drops fresher rows before they can be rendered", () => {
        const now = new Date("2026-12-04T22:15:00.000Z")
        const rows = publishedSnapshots(
            [
                { capturedAt: "2026-12-02T22:15:00.000Z", symbol: "MSFT" },
                { capturedAt: "2026-12-04T21:00:00.000Z", symbol: "AMZN" },
            ],
            now
        )
        expect(rows.map((row) => row.symbol)).toEqual(["MSFT"])
    })
})

describe("public holdings", () => {
    it("returns symbol and weight only", () => {
        const rows = toPublicHoldings([
            { symbol: "MSFT", quantity: 10, unitPrice: 420, currency: "USD", included: true, withholdReason: null },
            { symbol: "PENNY", quantity: 1000, unitPrice: 0.4, currency: "USD", included: false, withholdReason: "volume" },
        ])
        expect(rows).toEqual([{ symbol: "MSFT", weightPct: 100 }])
        expect(Object.keys(rows[0]).sort()).toEqual(["symbol", "weightPct"])
    })
})

describe("directory order", () => {
    it("sorts names A to Z", () => {
        const ordered = directoryOrder([
            { displayName: "Sam Okonkwo", slug: "sam" },
            { displayName: "Avery Chen", slug: "avery" },
            { displayName: "Jordan Hale", slug: "jordan" },
        ])
        expect(ordered.map((row) => row.slug)).toEqual(["avery", "jordan", "sam"])
    })
})

describe("alert sentences", () => {
    it("states the fact, the weight, and the as at time", () => {
        expect(
            positionChangeSentence({
                name: "Avery Chen",
                symbol: "AAPL",
                kind: "open",
                weightPct: 4,
                capturedAt: "2026-12-04T22:15:00.000Z",
            })
        ).toBe("Avery Chen opened a position in AAPL, now 4% weight, as at 4 Dec 2026, 22:15 UTC.")
        expect(formatWeight(31.15)).toBe("31.15%")
    })
})

describe("read-only SnapTrade scope", () => {
    it("never requests trade", () => {
        expect(SNAPTRADE_SCOPE.split(" ")).toEqual(["openid", "profile", "email", "read"])
        expect(SNAPTRADE_SCOPE.split(" ")).not.toContain("trade")
        expect(BROKER_CONNECTION_TYPE).toBe("read")
        expect(portalBody("https://example.com/following/connect/return")).toMatchObject({ connectionType: "read" })
    })

    it("keeps symbol and quantity and drops brokerage prices", () => {
        const positions = positionsFromPayload([
            {
                symbol: { symbol: { raw_symbol: "AAPL", symbol: "AAPL" } },
                units: 2,
                price: 999,
                market_value: 1998,
            },
        ])
        expect(positions).toEqual([{ symbol: "AAPL", quantity: 2 }])
        expect(positions?.[0] && Object.keys(positions[0]).sort()).toEqual(["quantity", "symbol"])
    })
})

describe("allowlist", () => {
    it("caps the invite list at 5", () => {
        const result = allowlist({
            COPY_TRADING_ALLOWLIST: "a@example.com,b@example.com,c@example.com,d@example.com,e@example.com,f@example.com",
        })
        expect(result.emails).toHaveLength(5)
        expect(result.truncated).toBe(true)
        expect(result.emails).not.toContain("f@example.com")
    })

    it("uses the default dollar-volume floor", () => {
        expect(minAvgDollarVolume({})).toBe(1_000_000)
        expect(minAvgDollarVolume({ FOLLOWING_MIN_AVG_DOLLAR_VOLUME: "250000" })).toBe(250_000)
    })
})
