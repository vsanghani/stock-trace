import { formatCurrency, formatRate, formatSignedPercent } from "@/lib/format"
import { privatePageMetadata } from "@/lib/site"
import {
    DEFAULT_BACKTEST_CONFIG,
    DEFAULT_SMA_FAST,
    DEFAULT_SMA_SLOW,
    runBuyAndHold,
    runSmaCrossover,
    type BacktestResult,
    type Fill,
} from "@/lib/backtest/engine"
import {
    DEMO_BARS,
    DEMO_FIXTURE_DESCRIPTION,
    DEMO_FIXTURE_LABEL,
    DEMO_SYMBOL,
} from "@/lib/backtest/fixture"

export const metadata = privatePageMetadata(
    "Backtest",
    "Proof of concept: an SMA 50/200 crossover on bundled sample prices, compared with buy and hold."
)

const SAMPLE_STEP = 21

export default function BacktestPage() {
    const strategy = runSmaCrossover(DEMO_BARS, DEFAULT_BACKTEST_CONFIG)
    const baseline = runBuyAndHold(DEMO_BARS, DEFAULT_BACKTEST_CONFIG)
    const curve = sampleCurve(strategy, baseline, SAMPLE_STEP)
    const first = DEMO_BARS[0]
    const last = DEMO_BARS[DEMO_BARS.length - 1]

    return (
        <div className="container mx-auto max-w-5xl px-4 py-8">
            <div className="space-y-8">
                <header className="space-y-4">
                    <div className="inline-flex items-center rounded-full bg-amber-500/10 px-4 py-1.5 text-sm font-medium text-amber-600 dark:text-amber-400">
                        {DEMO_FIXTURE_LABEL} for this proof of concept
                    </div>
                    <div className="space-y-2">
                        <h1 className="text-4xl font-extrabold tracking-tighter">Backtest</h1>
                        <p className="max-w-2xl text-muted-foreground">
                            {DEMO_SYMBOL} only. Long while the {DEFAULT_SMA_FAST}-session average is above the{" "}
                            {DEFAULT_SMA_SLOW}-session average, compared with buying the first close and holding it.
                            Starting cash {formatCurrency(DEFAULT_BACKTEST_CONFIG.startingCash)}, fee{" "}
                            {formatCurrency(DEFAULT_BACKTEST_CONFIG.feePerTrade)} per trade, slippage{" "}
                            {formatRate(DEFAULT_BACKTEST_CONFIG.slippageRate, 1)}. Orders fill on the signal close.
                        </p>
                    </div>
                    <p className="max-w-2xl text-sm text-muted-foreground">{DEMO_FIXTURE_DESCRIPTION}</p>
                    <p className="text-sm font-medium">This is general information and not financial advice.</p>
                </header>

                <section className="grid gap-4 md:grid-cols-2">
                    <ResultCard
                        title="SMA 50/200 crossover"
                        result={strategy}
                    />
                    <ResultCard
                        title="Buy and hold"
                        result={baseline}
                    />
                </section>

                <p className="text-sm text-muted-foreground">
                    {DEMO_BARS.length} weekday closes from {first.date} to {last.date}. The curve table keeps every{" "}
                    {SAMPLE_STEP}th session plus the last close.
                </p>

                <section className="space-y-3">
                    <h2 className="text-2xl font-bold">Equity curve</h2>
                    <div className="glass overflow-hidden rounded-xl">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-border bg-muted/70 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-6 py-4">Date</th>
                                        <th className="px-6 py-4">Close</th>
                                        <th className="px-6 py-4">SMA equity</th>
                                        <th className="px-6 py-4">Buy and hold</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {curve.map((row) => (
                                        <tr key={row.date} className="transition-colors hover:bg-muted/60">
                                            <td className="px-6 py-3 font-mono">{row.date}</td>
                                            <td className="px-6 py-3">{formatCurrency(row.close)}</td>
                                            <td className="px-6 py-3">{formatCurrency(row.strategy)}</td>
                                            <td className="px-6 py-3">{formatCurrency(row.baseline)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>

                <section className="space-y-3">
                    <h2 className="text-2xl font-bold">SMA crossover trades</h2>
                    <div className="glass overflow-hidden rounded-xl">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-border bg-muted/70 text-xs uppercase text-muted-foreground">
                                    <tr>
                                        <th className="px-6 py-4">Date</th>
                                        <th className="px-6 py-4">Side</th>
                                        <th className="px-6 py-4">Close</th>
                                        <th className="px-6 py-4">Fill</th>
                                        <th className="px-6 py-4">Shares</th>
                                        <th className="px-6 py-4">Fee</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {strategy.fills.map((fill) => (
                                        <tr key={`${fill.date}-${fill.side}`} className="transition-colors hover:bg-muted/60">
                                            <td className="px-6 py-3 font-mono">{fill.date}</td>
                                            <td className="px-6 py-3">
                                                <SideBadge side={fill.side} />
                                            </td>
                                            <td className="px-6 py-3">{formatCurrency(fill.close)}</td>
                                            <td className="px-6 py-3">{formatCurrency(fill.fillPrice)}</td>
                                            <td className="px-6 py-3 font-mono">{formatShares(fill.shares)}</td>
                                            <td className="px-6 py-3">{formatCurrency(fill.fee)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    )
}

function ResultCard({ title, result }: { title: string; result: BacktestResult }) {
    return (
        <article className="glass space-y-4 rounded-xl p-6">
            <h2 className="text-lg font-semibold">{title}</h2>
            <dl className="grid grid-cols-2 gap-4">
                <Metric
                    label="Total return"
                    value={formatSignedPercent(result.totalReturn * 100, 2)}
                    className={returnClass(result.totalReturn)}
                />
                <Metric label="Final value" value={formatCurrency(result.finalValue)} />
                <Metric label="Max drawdown" value={formatRate(result.maxDrawdown, 2)} />
                <Metric label="Trades" value={String(result.tradeCount)} />
            </dl>
        </article>
    )
}

function Metric({ label, value, className }: { label: string; value: string; className?: string }) {
    return (
        <div className="space-y-1">
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
            <dd className={`font-mono text-lg font-semibold ${className ?? ""}`}>{value}</dd>
        </div>
    )
}

function SideBadge({ side }: { side: Fill["side"] }) {
    const className = side === "buy"
        ? "bg-green-500/10 text-green-500"
        : "bg-red-500/10 text-red-500"

    return (
        <span className={`rounded-full px-2 py-1 text-xs font-bold uppercase ${className}`}>
            {side}
        </span>
    )
}

function returnClass(rate: number): string {
    if (rate > 0) return "text-green-500"
    if (rate < 0) return "text-red-500"
    return "text-foreground"
}

function formatShares(shares: number): string {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format(shares)
}

type CurveRow = {
    date: string
    close: number
    strategy: number
    baseline: number
}

function sampleCurve(strategy: BacktestResult, baseline: BacktestResult, step: number): CurveRow[] {
    const rows: CurveRow[] = []
    for (let index = 0; index < strategy.equity.length; index += step) {
        rows.push(curveRow(strategy, baseline, index))
    }
    const last = strategy.equity.length - 1
    if (last >= 0 && rows.at(-1)?.date !== strategy.equity[last].date) {
        rows.push(curveRow(strategy, baseline, last))
    }
    return rows
}

function curveRow(strategy: BacktestResult, baseline: BacktestResult, index: number): CurveRow {
    const point = strategy.equity[index]
    return {
        date: point.date,
        close: point.close,
        strategy: point.equity,
        baseline: baseline.equity[index].equity,
    }
}
