import { describe, expect, it } from "vitest"

import {
    DEMO_BARS,
    DEMO_FIXTURE_DESCRIPTION,
    DEMO_FIXTURE_LABEL,
    DEMO_SYMBOL,
} from "../fixture"
import {
    DEFAULT_BACKTEST_CONFIG,
    runBuyAndHold,
    runSmaCrossover,
    simpleMovingAverage,
    type BacktestConfig,
    type DailyBar,
} from "../engine"

const COSTLESS: BacktestConfig = {
    startingCash: 10_000,
    feePerTrade: 0,
    slippageRate: 0,
}

function bars(closes: number[], start = "2024-01-02"): DailyBar[] {
    const cursor = new Date(`${start}T00:00:00.000Z`)
    return closes.map((close) => {
        while (cursor.getUTCDay() === 0 || cursor.getUTCDay() === 6) {
            cursor.setUTCDate(cursor.getUTCDate() + 1)
        }
        const date = cursor.toISOString().slice(0, 10)
        cursor.setUTCDate(cursor.getUTCDate() + 1)
        return { date, close }
    })
}

describe("defaults", () => {
    it("uses the proof-of-concept account", () => {
        expect(DEFAULT_BACKTEST_CONFIG).toEqual({
            startingCash: 10_000,
            feePerTrade: 10,
            slippageRate: 0.001,
        })
    })
})

describe("simpleMovingAverage", () => {
    const closes = [1, 2, 3, 4]

    it("averages the window ending at the index", () => {
        expect(simpleMovingAverage(closes, 2, 3)).toBe(2)
        expect(simpleMovingAverage(closes, 3, 2)).toBe(3.5)
    })

    it("returns null until the window is full", () => {
        expect(simpleMovingAverage(closes, 1, 3)).toBeNull()
        expect(simpleMovingAverage(closes, 4, 2)).toBeNull()
    })
})

describe("runBuyAndHold", () => {
    it("turns a costless doubling into a 100% return with one trade", () => {
        const result = runBuyAndHold(
            [
                { date: "2024-01-02", close: 50 },
                { date: "2024-01-03", close: 100 },
            ],
            COSTLESS
        )

        expect(result.tradeCount).toBe(1)
        expect(result.fills[0]).toMatchObject({ date: "2024-01-02", side: "buy", shares: 200, fee: 0 })
        expect(result.finalValue).toBe(20_000)
        expect(result.totalReturn).toBe(1)
        expect(result.maxDrawdown).toBe(0)
        expect(result.equity.map((point) => point.equity)).toEqual([10_000, 20_000])
    })

    it("charges the fee and slippage on the entry and marks the open book at the close", () => {
        const series = bars([100, 110, 90])
        const result = runBuyAndHold(series, DEFAULT_BACKTEST_CONFIG)

        const fillPrice = 100 * 1.001
        const shares = (10_000 - 10) / fillPrice
        const equities = [shares * 100, shares * 110, shares * 90]
        let peak = 10_000
        let maxDrawdown = 0
        for (const marked of equities) {
            if (marked > peak) peak = marked
            maxDrawdown = Math.max(maxDrawdown, (peak - marked) / peak)
        }

        expect(result.tradeCount).toBe(1)
        expect(result.fills[0].fillPrice).toBeCloseTo(fillPrice, 10)
        expect(result.fills[0].shares).toBeCloseTo(shares, 10)
        expect(result.equity.map((point) => point.equity)).toEqual(
            equities.map((marked) => expect.closeTo(marked, 8))
        )
        expect(result.finalValue).toBeCloseTo(equities[2], 8)
        expect(result.totalReturn).toBeCloseTo((equities[2] - 10_000) / 10_000, 10)
        expect(result.maxDrawdown).toBeCloseTo(maxDrawdown, 10)
    })

    it("records a 50% drawdown when the close halves and then recovers", () => {
        const result = runBuyAndHold(bars([100, 50, 100]), COSTLESS)

        expect(result.equity.map((point) => point.equity)).toEqual([10_000, 5_000, 10_000])
        expect(result.maxDrawdown).toBe(0.5)
        expect(result.totalReturn).toBe(0)
    })

    it("stays in cash when the fee consumes the account", () => {
        const result = runBuyAndHold(bars([100, 110]), {
            startingCash: 10,
            feePerTrade: 10,
            slippageRate: 0,
        })

        expect(result.tradeCount).toBe(0)
        expect(result.finalValue).toBe(10)
        expect(result.totalReturn).toBe(0)
        expect(result.maxDrawdown).toBe(0)
    })
})

describe("runSmaCrossover", () => {
    const series = bars([10, 10, 10, 10, 12, 14, 16, 8, 6, 4])

    it("buys while the fast average is above the slow average and sells on the cross down", () => {
        const result = runSmaCrossover(series, {
            startingCash: 1_000,
            feePerTrade: 10,
            slippageRate: 0.001,
        }, { fast: 2, slow: 4 })

        const buyFill = 12 * 1.001
        const shares = (1_000 - 10) / buyFill
        const sellFill = 8 * 0.999
        const cash = shares * sellFill - 10

        expect(result.fills.map((fill) => [fill.date, fill.side])).toEqual([
            ["2024-01-08", "buy"],
            ["2024-01-11", "sell"],
        ])
        expect(result.tradeCount).toBe(2)
        expect(result.fills[0].shares).toBeCloseTo(shares, 10)
        expect(result.finalValue).toBeCloseTo(cash, 8)
        expect(result.equity.at(-1)?.equity).toBeCloseTo(cash, 8)
        expect(result.totalReturn).toBeCloseTo((cash - 1_000) / 1_000, 10)
    })

    it("does not sell a position that cannot cover the fee", () => {
        const result = runSmaCrossover(bars([10, 12, 1]), {
            startingCash: 20,
            feePerTrade: 10,
            slippageRate: 0,
        }, { fast: 1, slow: 2 })

        expect(result.fills.map((fill) => fill.side)).toEqual(["buy"])
        expect(result.finalValue).toBeCloseTo((10 / 12) * 1, 10)
    })

    it("holds cash until the default slow window exists", () => {
        const result = runSmaCrossover(bars([100, 101, 102, 103, 104]), DEFAULT_BACKTEST_CONFIG)

        expect(result.tradeCount).toBe(0)
        expect(result.finalValue).toBe(10_000)
        expect(result.equity).toHaveLength(5)
    })

    it("rejects a slow period that is not longer than the fast period", () => {
        expect(() => runSmaCrossover(bars([1, 2, 3]), COSTLESS, { fast: 2, slow: 2 })).toThrow(/slow period/)
        expect(() => runSmaCrossover(bars([1, 2, 3]), COSTLESS, { fast: 1.5, slow: 3 })).toThrow(/fast period/)
    })
})

describe("validation", () => {
    it("rejects empty, unordered, and non-positive input", () => {
        expect(() => runBuyAndHold([], COSTLESS)).toThrow(/at least one/)
        expect(() => runBuyAndHold([{ date: "2024-1-02", close: 10 }], COSTLESS)).toThrow(/YYYY-MM-DD/)
        expect(() =>
            runBuyAndHold(
                [
                    { date: "2024-01-03", close: 10 },
                    { date: "2024-01-03", close: 11 },
                ],
                COSTLESS
            )
        ).toThrow(/strictly increasing/)
        expect(() => runBuyAndHold([{ date: "2024-01-02", close: 0 }], COSTLESS)).toThrow(/close/)
        expect(() => runBuyAndHold(bars([100]), { ...COSTLESS, startingCash: 0 })).toThrow(/startingCash/)
        expect(() => runBuyAndHold(bars([100]), { ...COSTLESS, feePerTrade: -1 })).toThrow(/feePerTrade/)
        expect(() => runBuyAndHold(bars([100]), { ...COSTLESS, slippageRate: 1 })).toThrow(/slippageRate/)
    })
})

describe("demo fixture", () => {
    it("is labeled sample data and is long enough for an SMA 200", () => {
        expect(DEMO_SYMBOL).toBe("DEMO")
        expect(DEMO_FIXTURE_LABEL.toLowerCase()).toContain("sample")
        expect(DEMO_FIXTURE_DESCRIPTION.toLowerCase()).toContain("fixture")
        expect(DEMO_BARS).toHaveLength(510)
        expect(DEMO_BARS[0]).toEqual({ date: "2022-01-03", close: 100.12 })
        expect(DEMO_BARS.at(-1)).toEqual({ date: "2023-12-15", close: 61.26 })
        expect(new Set(DEMO_BARS.map((bar) => bar.date)).size).toBe(DEMO_BARS.length)
    })

    it("runs the SMA 50/200 crossover and a buy-and-hold baseline on the fixture", () => {
        const strategy = runSmaCrossover(DEMO_BARS, DEFAULT_BACKTEST_CONFIG)
        const baseline = runBuyAndHold(DEMO_BARS, DEFAULT_BACKTEST_CONFIG)

        expect(baseline.tradeCount).toBe(1)
        expect(baseline.fills[0].side).toBe("buy")
        expect(strategy.tradeCount).toBeGreaterThanOrEqual(2)
        expect(strategy.fills.some((fill) => fill.side === "sell")).toBe(true)
        expect(strategy.equity).toHaveLength(DEMO_BARS.length)
        expect(baseline.equity).toHaveLength(DEMO_BARS.length)
        expect(strategy.finalValue).toBeGreaterThan(0)
        expect(baseline.finalValue).toBeGreaterThan(0)
        expect(strategy.maxDrawdown).toBeGreaterThan(0)
        expect(strategy.maxDrawdown).toBeLessThanOrEqual(1)
        expect(Number.isFinite(strategy.totalReturn)).toBe(true)
        expect(Number.isFinite(baseline.totalReturn)).toBe(true)
    })
})
