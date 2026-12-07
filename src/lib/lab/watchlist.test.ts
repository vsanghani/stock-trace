import { describe, expect, it } from "vitest"

import {
    DEFAULT_WATCHLIST,
    MAX_WATCHLIST,
    WATCHLIST_STORAGE_KEY,
    addWatchSymbol,
    parseWatchlist,
    removeWatchSymbol,
    serializeWatchlist,
} from "./watchlist"

describe("watchlist", () => {
    it("starts from a mixed US and ASX list of 15 to 20 names", () => {
        expect(DEFAULT_WATCHLIST.length).toBeGreaterThanOrEqual(15)
        expect(DEFAULT_WATCHLIST.length).toBeLessThanOrEqual(20)
        expect(DEFAULT_WATCHLIST).toEqual(expect.arrayContaining(["AAPL", "MSFT", "NVDA", "BHP.AX", "CBA.AX"]))
        expect(WATCHLIST_STORAGE_KEY).toBe("plutox.lab.perspective.watchlist")
    })

    it("restores a saved list and falls back when storage is unusable", () => {
        expect(parseWatchlist(null)).toEqual([...DEFAULT_WATCHLIST])
        expect(parseWatchlist("not json")).toEqual([...DEFAULT_WATCHLIST])
        expect(parseWatchlist("[]")).toEqual([...DEFAULT_WATCHLIST])
        expect(parseWatchlist(JSON.stringify(["bhp.ax", "AAPL", "AAPL", "not a ticker"]))).toEqual([
            "BHP.AX",
            "AAPL",
        ])
    })

    it("round-trips through localStorage JSON", () => {
        const saved = serializeWatchlist(["msft", "MSFT", "csl.ax"])
        expect(parseWatchlist(saved)).toEqual(["MSFT", "CSL.AX"])
    })

    it("adds and removes symbols and stops at the batch cap", () => {
        const added = addWatchSymbol(["AAPL"], " tsla ")
        expect(added).toEqual({ symbols: ["AAPL", "TSLA"], error: null })
        expect(addWatchSymbol(added.symbols, "TSLA").error).toMatch(/already/)
        expect(addWatchSymbol(["AAPL"], "bad symbol").error).toMatch(/ticker/i)
        expect(removeWatchSymbol(["AAPL", "TSLA"], "AAPL")).toEqual(["TSLA"])

        const full = Array.from({ length: MAX_WATCHLIST }, (_, index) => `S${index}`)
        expect(addWatchSymbol(full, "AAPL").error).toMatch(/25/)
    })

    it("trims a stored list that is longer than the cap", () => {
        const raw = JSON.stringify(Array.from({ length: 40 }, (_, index) => `T${index}`))
        expect(parseWatchlist(raw)).toHaveLength(MAX_WATCHLIST)
    })
})
