/**
 * Single-symbol daily backtest.
 *
 * Pure module: no I/O, no clock, and no market-data client. Callers pass
 * bars in. Orders fill on the signal bar's close. Buys pay that close times
 * one plus the slippage rate, sells receive it times one minus the rate, and
 * every fill pays a fixed cash fee.
 *
 * Long only. Buy-and-hold buys on the first bar and never sells. The moving
 * average crossover is long while the fast average is above the slow average
 * and flat otherwise, including the sessions before the slow average exists.
 * An open position is marked to market at the close. Final value is that
 * mark, not a forced liquidation.
 */

export type DailyBar = {
    date: string
    close: number
}

export type BacktestConfig = {
    startingCash: number
    /** Cash deducted on every fill. */
    feePerTrade: number
    /** Fraction added to buys and subtracted from sells. 0.001 is 0.1%. */
    slippageRate: number
}

export const DEFAULT_BACKTEST_CONFIG: BacktestConfig = {
    startingCash: 10_000,
    feePerTrade: 10,
    slippageRate: 0.001,
}

export const DEFAULT_SMA_FAST = 50
export const DEFAULT_SMA_SLOW = 200

export type TradeSide = "buy" | "sell"

export type Fill = {
    date: string
    side: TradeSide
    close: number
    fillPrice: number
    shares: number
    fee: number
}

export type EquityPoint = {
    date: string
    close: number
    equity: number
}

export type BacktestResult = {
    startingCash: number
    finalValue: number
    /** `(finalValue - startingCash) / startingCash`. A loss is negative. */
    totalReturn: number
    /** Largest peak-to-trough drop as a fraction of the peak, from zero to one. */
    maxDrawdown: number
    tradeCount: number
    fills: Fill[]
    equity: EquityPoint[]
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function simpleMovingAverage(closes: readonly number[], index: number, period: number): number | null {
    if (period < 1 || index < period - 1 || index >= closes.length) return null
    let sum = 0
    for (let cursor = index - period + 1; cursor <= index; cursor++) {
        sum += closes[cursor]
    }
    return sum / period
}

export function runBuyAndHold(bars: readonly DailyBar[], config: BacktestConfig): BacktestResult {
    const validated = validate(bars, config)
    return simulate(validated, config, () => "long")
}

export function runSmaCrossover(
    bars: readonly DailyBar[],
    config: BacktestConfig,
    periods: { fast?: number; slow?: number } = {}
): BacktestResult {
    const fast = periods.fast ?? DEFAULT_SMA_FAST
    const slow = periods.slow ?? DEFAULT_SMA_SLOW
    assertPeriods(fast, slow)
    const validated = validate(bars, config)
    const closes = validated.map((bar) => bar.close)

    return simulate(validated, config, (index) => {
        const fastAverage = simpleMovingAverage(closes, index, fast)
        const slowAverage = simpleMovingAverage(closes, index, slow)
        if (fastAverage === null || slowAverage === null) return "flat"
        if (fastAverage > slowAverage) return "long"
        if (fastAverage < slowAverage) return "flat"
        return "hold"
    })
}

type Target = "long" | "flat" | "hold"

function simulate(
    bars: readonly DailyBar[],
    config: BacktestConfig,
    targetAt: (index: number) => Target
): BacktestResult {
    let cash = config.startingCash
    let shares = 0
    const fills: Fill[] = []
    const equity: EquityPoint[] = []
    let peak = config.startingCash
    let maxDrawdown = 0

    for (let index = 0; index < bars.length; index++) {
        const bar = bars[index]
        const target = targetAt(index)

        if (target === "long" && shares === 0) {
            const bought = tryBuy(cash, bar, config)
            if (bought) {
                cash = bought.cash
                shares = bought.shares
                fills.push(bought.fill)
            }
        } else if (target === "flat" && shares > 0) {
            const sold = trySell(shares, bar, config)
            if (sold) {
                cash = sold.cash
                shares = 0
                fills.push(sold.fill)
            }
        }

        const marked = cash + shares * bar.close
        equity.push({ date: bar.date, close: bar.close, equity: marked })
        if (marked > peak) peak = marked
        if (peak > 0) {
            const drawdown = (peak - marked) / peak
            if (drawdown > maxDrawdown) maxDrawdown = drawdown
        }
    }

    const finalValue = equity[equity.length - 1]?.equity ?? config.startingCash

    return {
        startingCash: config.startingCash,
        finalValue,
        totalReturn: (finalValue - config.startingCash) / config.startingCash,
        maxDrawdown,
        tradeCount: fills.length,
        fills,
        equity,
    }
}

function tryBuy(cash: number, bar: DailyBar, config: BacktestConfig): { cash: number; shares: number; fill: Fill } | null {
    const fillPrice = bar.close * (1 + config.slippageRate)
    if (!(cash > config.feePerTrade) || !(fillPrice > 0)) return null

    const shares = (cash - config.feePerTrade) / fillPrice
    return {
        cash: 0,
        shares,
        fill: {
            date: bar.date,
            side: "buy",
            close: bar.close,
            fillPrice,
            shares,
            fee: config.feePerTrade,
        },
    }
}

function trySell(shares: number, bar: DailyBar, config: BacktestConfig): { cash: number; fill: Fill } | null {
    const fillPrice = bar.close * (1 - config.slippageRate)
    const gross = shares * fillPrice
    if (!(fillPrice > 0) || gross < config.feePerTrade) return null

    return {
        cash: gross - config.feePerTrade,
        fill: {
            date: bar.date,
            side: "sell",
            close: bar.close,
            fillPrice,
            shares,
            fee: config.feePerTrade,
        },
    }
}

function validate(bars: readonly DailyBar[], config: BacktestConfig): DailyBar[] {
    if (!Number.isFinite(config.startingCash) || config.startingCash <= 0) {
        throw new Error("startingCash must be a finite number greater than zero")
    }
    if (!Number.isFinite(config.feePerTrade) || config.feePerTrade < 0) {
        throw new Error("feePerTrade must be a finite number greater than or equal to zero")
    }
    if (!Number.isFinite(config.slippageRate) || config.slippageRate < 0 || config.slippageRate >= 1) {
        throw new Error("slippageRate must be a finite number from 0 inclusive to 1 exclusive")
    }
    if (bars.length === 0) {
        throw new Error("bars must contain at least one daily close")
    }

    let previousDate = ""
    return bars.map((bar) => {
        if (typeof bar.date !== "string" || !ISO_DATE.test(bar.date)) {
            throw new Error(`bar date must be YYYY-MM-DD, received ${String(bar.date)}`)
        }
        if (previousDate && bar.date <= previousDate) {
            throw new Error(`bars must be strictly increasing by date, received ${bar.date} after ${previousDate}`)
        }
        if (!Number.isFinite(bar.close) || bar.close <= 0) {
            throw new Error(`close must be a finite number greater than zero on ${bar.date}`)
        }
        previousDate = bar.date
        return { date: bar.date, close: bar.close }
    })
}

function assertPeriods(fast: number, slow: number): void {
    if (!Number.isInteger(fast) || fast < 1) {
        throw new Error("fast period must be an integer greater than or equal to 1")
    }
    if (!Number.isInteger(slow) || slow <= fast) {
        throw new Error("slow period must be an integer greater than the fast period")
    }
}
