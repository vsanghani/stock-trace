import { existsSync } from "node:fs"
import path from "node:path"
import { describe, expect, it, vi } from "vitest"

import perspective from "@perspective-dev/client"

import { mapYahooQuote, type YahooQuoteFields } from "@/lib/quotes/market-quote"

import { PERSPECTIVE_WASM, PERSPECTIVE_WASM_FILES } from "./perspective-assets"
import {
    ABS_CHANGE,
    DAY_RANGE,
    DAY_SPREAD,
    EXPRESSIONS,
    INDEX_COLUMN,
    PERSPECTIVE_DISCLAIMER,
    PRESETS,
    TABLE_SCHEMA,
    perspectiveTheme,
    presetById,
    toPerspectiveRow,
} from "./perspective-view"

const yahoo: YahooQuoteFields = {
    symbol: "AAPL",
    shortName: "Apple Inc.",
    fullExchangeName: "NasdaqGS",
    currency: "USD",
    regularMarketPrice: 10,
    regularMarketChange: -1.5,
    regularMarketChangePercent: -1.5,
    regularMarketDayHigh: 12,
    regularMarketDayLow: 8,
    regularMarketVolume: 1000,
    marketCap: 5_000_000_000_000,
    regularMarketTime: new Date("2026-12-04T21:00:01.000Z"),
    exchangeTimezoneName: "America/New_York",
}

describe("perspective rows", () => {
    it("maps a Yahoo quote into the indexed table shape", () => {
        const row = toPerspectiveRow(mapYahooQuote(yahoo, "AAPL")!)
        expect(row).toMatchObject({
            Symbol: "AAPL",
            Name: "Apple Inc.",
            Exchange: "NasdaqGS",
            Currency: "USD",
            Price: 10,
            Change: -1.5,
            "Change %": -1.5,
            "Day high": 12,
            "Day low": 8,
            Volume: 1000,
            "Market cap": 5_000_000_000_000,
            Updated: Date.parse("2026-12-04T21:00:01.000Z"),
        })
        expect(TABLE_SCHEMA[INDEX_COLUMN]).toBe("string")
        expect(PERSPECTIVE_DISCLAIMER).toBe("Prices may be delayed and are not advice.")
        expect(PERSPECTIVE_DISCLAIMER).not.toMatch(/vertex|studio/i)
    })

    it("serves wasm from public paths that match the installed packages", () => {
        expect(PERSPECTIVE_WASM.server).toBe("/perspective/perspective-server.wasm")
        expect(PERSPECTIVE_WASM.viewer).toBe("/perspective/perspective-viewer.wasm")
        for (const file of PERSPECTIVE_WASM_FILES) {
            expect(existsSync(path.join(process.cwd(), "node_modules", file.packagePath))).toBe(true)
            expect(file.publicPath.endsWith(".wasm")).toBe(true)
        }
    })

    it("ships four presets: grid, movers, bars, and an exchange pivot", () => {
        expect(PRESETS.map((preset) => preset.id)).toEqual(["grid", "movers", "bars", "exchange"])
        expect(presetById("grid").config.plugin).toBe("Datagrid")
        expect(presetById("movers").config.sort).toEqual([["Change %", "desc abs"]])
        expect(presetById("bars").config).toMatchObject({
            plugin: "Y Bar",
            group_by: ["Symbol"],
            columns: ["Change %"],
        })
        expect(presetById("exchange").config.group_by).toEqual(["Exchange"])
        expect(EXPRESSIONS[DAY_RANGE]).toContain('"Price"')
        expect(EXPRESSIONS[ABS_CHANGE]).toContain('"Change %"')
        expect(EXPRESSIONS[DAY_SPREAD]).toContain('"Day high"')
        for (const preset of PRESETS) {
            expect(preset.config.expressions).toBe(EXPRESSIONS)
        }
    })

    it("uses the dark Perspective theme unless the page is light", () => {
        expect(perspectiveTheme(undefined)).toBe("Pro Dark")
        expect(perspectiveTheme("dark")).toBe("Pro Dark")
        expect(perspectiveTheme("light")).toBe("Pro Light")
    })
})

describe("perspective engine", () => {
    it("upserts on symbol and recomputes the day-range column", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => {})
        // Vitest runs the Node build, whose `table()` is not on the browser types.
        const engine = perspective as unknown as {
            table(
                schema: Record<string, string>,
                options?: { index?: string }
            ): Promise<{
                update(rows: object[]): Promise<void>
                view(config: Record<string, unknown>): Promise<{
                    to_json(): Promise<unknown>
                    delete(): Promise<void>
                }>
                delete(): Promise<void>
            }>
        }
        const table = await engine.table({ ...TABLE_SCHEMA }, { index: INDEX_COLUMN })
        const first = toPerspectiveRow(mapYahooQuote(yahoo, "AAPL")!)
        const flat = toPerspectiveRow(
            mapYahooQuote(
                {
                    ...yahoo,
                    symbol: "FLAT",
                    shortName: "Flat",
                    regularMarketPrice: 5,
                    regularMarketChangePercent: 0,
                    regularMarketDayHigh: 5,
                    regularMarketDayLow: 5,
                    marketCap: undefined,
                },
                "FLAT"
            )!
        )
        await table.update([first, flat])
        await table.update([{ ...first, Price: 11, "Change %": 0.5 }])

        const view = await table.view({
            expressions: EXPRESSIONS,
            columns: ["Symbol", "Price", "Change %", DAY_RANGE, ABS_CHANGE, DAY_SPREAD, "Market cap"],
            sort: [["Symbol", "asc"]],
        })
        const rows = (await view.to_json()) as Array<Record<string, unknown>>
        expect(rows).toEqual([
            {
                Symbol: "AAPL",
                Price: 11,
                "Change %": 0.5,
                [DAY_RANGE]: 75,
                [ABS_CHANGE]: 0.5,
                [DAY_SPREAD]: 4,
                "Market cap": 5_000_000_000_000,
            },
            {
                Symbol: "FLAT",
                Price: 5,
                "Change %": 0,
                [DAY_RANGE]: 0,
                [ABS_CHANGE]: 0,
                [DAY_SPREAD]: 0,
                "Market cap": null,
            },
        ])
        await view.delete()
        await table.delete()
        vi.restoreAllMocks()
    })
})
