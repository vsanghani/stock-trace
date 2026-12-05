import { describe, expect, it } from "vitest"

import { TICKER_DEBOUNCE_MS, TickerLookupQueue, normalizeTicker, spotNote } from "./tickerLookup"

describe("ticker lookup", () => {
    it("trims and uppercases, and treats a blank field as nothing to fetch", () => {
        expect(normalizeTicker(" aapl ")).toBe("AAPL")
        expect(normalizeTicker("Msft")).toBe("MSFT")
        expect(normalizeTicker("   ")).toBe("")
        expect(TICKER_DEBOUNCE_MS).toBe(500)
    })

    it("describes the last print with its market time", () => {
        expect(
            spotNote({
                symbol: "AAPL",
                price: 351.186,
                asOf: "2026-12-01T21:00:01.000Z",
                timeZone: "America/New_York",
            })
        ).toBe("AAPL last price 351.19, as of 1 Dec 2026, 4:00 pm GMT-5")
    })

    it("lets only the latest request win and aborts the one before it", () => {
        const queue = new TickerLookupQueue()
        const first = queue.start()
        const second = queue.start()

        expect(first.signal.aborted).toBe(true)
        expect(second.signal.aborted).toBe(false)
        expect(queue.isCurrent(first.generation)).toBe(false)
        expect(queue.isCurrent(second.generation)).toBe(true)
    })
})
