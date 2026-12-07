import { describe, expect, it } from "vitest"

import {
    createInflightGate,
    loadMarketQuotes,
    mapYahooQuote,
    parseTickerList,
    quoteErrorMessage,
    readQuoteBatch,
    resolveQuoteQuery,
    toPublicQuote,
    type QuoteLookup,
    type YahooQuoteFields,
} from "./market-quote"

const aapl: YahooQuoteFields = {
    symbol: "AAPL",
    shortName: "Apple Inc.",
    fullExchangeName: "NasdaqGS",
    exchange: "NMS",
    currency: "USD",
    regularMarketPrice: 345.87,
    regularMarketChange: -0.98,
    regularMarketChangePercent: -0.28254604,
    regularMarketDayHigh: 350.9199,
    regularMarketDayLow: 344.27,
    regularMarketVolume: 34402411,
    marketCap: 5026245771264,
    regularMarketTime: new Date("2026-12-04T21:00:01.000Z"),
    exchangeTimezoneName: "America/New_York",
}

describe("mapYahooQuote", () => {
    it("keeps change percent as Yahoo percent points and the legacy quote fields", () => {
        const quote = mapYahooQuote(aapl, "aapl")
        expect(quote).toMatchObject({
            symbol: "AAPL",
            name: "Apple Inc.",
            exchange: "NasdaqGS",
            currency: "USD",
            price: 345.87,
            change: -0.98,
            changePct: -0.28254604,
            dayHigh: 350.9199,
            dayLow: 344.27,
            volume: 34402411,
            marketCap: 5026245771264,
            asOf: "2026-12-04T21:00:01.000Z",
            timeZone: "America/New_York",
        })
        expect(quote!.changePct).toBe(-0.28254604)

        const published = toPublicQuote(quote!)
        expect(published).toMatchObject({
            symbol: "AAPL",
            name: "Apple Inc.",
            price: 345.87,
            currency: "USD",
            asOf: "2026-12-04T21:00:01.000Z",
            timeZone: "America/New_York",
        })
    })

    it("leaves market cap empty when the quote omits it", () => {
        const quote = mapYahooQuote({ ...aapl, symbol: "SPY", marketCap: undefined, shortName: "SPY" }, "SPY")
        expect(quote?.marketCap).toBeNull()
        expect(quote?.name).toBe("SPY")
    })

    it("drops a quote with no finite price", () => {
        expect(mapYahooQuote({ ...aapl, regularMarketPrice: undefined }, "AAPL")).toBeNull()
        expect(mapYahooQuote({ ...aapl, regularMarketPrice: Number.NaN }, "AAPL")).toBeNull()
    })

    it("accepts an ISO print time", () => {
        const quote = mapYahooQuote({ ...aapl, regularMarketTime: "2026-12-04T21:00:01.000Z" }, "AAPL")
        expect(quote?.asOf).toBe("2026-12-04T21:00:01.000Z")
    })
})

describe("parseTickerList", () => {
    it("uppercases, dedupes, and splits invalid symbols out", () => {
        expect(parseTickerList(" aapl, msft, AAPL, bad symbol, bhp.ax ")).toEqual({
            symbols: ["AAPL", "MSFT", "BHP.AX"],
            invalid: ["BAD SYMBOL"],
        })
    })
})

describe("loadMarketQuotes", () => {
    it("maps a batch and reports a symbol the feed left out", async () => {
        const lookup: QuoteLookup = {
            async quote() {
                return [aapl, { symbol: "SPY", shortName: "SPY", regularMarketPrice: 728 }]
            },
        }
        const batch = await loadMarketQuotes(["AAPL", "SPY", "GONE"], lookup)
        expect(batch.quotes.map((quote) => quote.symbol)).toEqual(["AAPL", "SPY"])
        expect(batch.errors).toEqual([{ symbol: "GONE", error: "No price for GONE" }])
    })

    it("falls back per symbol when the batch call throws", async () => {
        const lookup: QuoteLookup = {
            async quote(symbols) {
                if (symbols.length > 1) throw new Error("batch failed")
                if (symbols[0] === "BAD") throw new Error("Yahoo 429 too many requests")
                return { ...aapl, symbol: symbols[0], shortName: symbols[0] }
            },
        }
        const batch = await loadMarketQuotes(["AAPL", "BAD"], lookup)
        expect(batch.quotes.map((quote) => quote.symbol)).toEqual(["AAPL"])
        expect(batch.errors).toEqual([{ symbol: "BAD", error: "Rate limited while loading BAD" }])
    })
})

describe("quoteErrorMessage", () => {
    it("names a rate limit and otherwise stays generic", () => {
        expect(quoteErrorMessage("AAPL", new Error("HTTP 429"))).toBe("Rate limited while loading AAPL")
        expect(quoteErrorMessage("AAPL", new Error("nope"))).toBe("No price for AAPL")
    })
})

describe("resolveQuoteQuery", () => {
    const lookup: QuoteLookup = {
        async quote(symbols) {
            return symbols.map((symbol) => ({ ...aapl, symbol, shortName: symbol }))
        },
    }

    it("keeps the single-ticker contract", async () => {
        const missing = await resolveQuoteQuery(new URLSearchParams("ticker="), lookup)
        expect(missing).toEqual({ status: 400, body: { error: "A ticker symbol is required" } })

        const ok = await resolveQuoteQuery(new URLSearchParams("ticker=aapl"), lookup)
        expect(ok.status).toBe(200)
        if (ok.status !== 200 || !("price" in ok.body)) throw new Error("expected a quote")
        expect(ok.body.symbol).toBe("AAPL")
        expect(ok.body.price).toBe(345.87)
        expect(ok.body.asOf).toBe("2026-12-04T21:00:01.000Z")
    })

    it("returns a batch for tickers", async () => {
        const result = await resolveQuoteQuery(new URLSearchParams("tickers=aapl,msft,!!!"), lookup)
        expect(result.status).toBe(200)
        if (result.status !== 200 || !("quotes" in result.body)) throw new Error("expected a batch")
        expect(result.body.quotes.map((quote) => quote.symbol)).toEqual(["AAPL", "MSFT"])
        expect(result.body.errors).toEqual([{ symbol: "!!!", error: "No price for !!!" }])
    })
})

describe("readQuoteBatch", () => {
    it("reads a batch and a single-quote error", () => {
        const batch = readQuoteBatch({
            fetchedAt: "2026-12-07T05:49:00.000Z",
            quotes: [{ symbol: "AAPL", price: 10, changePct: -0.2, marketCap: null }],
            errors: [{ symbol: "NOPE", error: "No price for NOPE" }],
        })
        expect(batch.quotes[0]).toMatchObject({ symbol: "AAPL", price: 10, changePct: -0.2, marketCap: null })
        expect(batch.errors).toEqual([{ symbol: "NOPE", error: "No price for NOPE" }])
        expect(readQuoteBatch({ error: "No price for AAPL" }).errors[0]?.error).toBe("No price for AAPL")
    })
})

describe("createInflightGate", () => {
    it("shares one load for the same key until it settles", async () => {
        const gate = createInflightGate()
        let calls = 0
        const load = () => {
            calls += 1
            return Promise.resolve({ quotes: [], errors: [], fetchedAt: "t" })
        }
        const [first, second] = await Promise.all([gate("AAPL", load), gate("AAPL", load)])
        expect(first).toBe(second)
        expect(calls).toBe(1)
        await gate("AAPL", load)
        expect(calls).toBe(2)
    })
})
