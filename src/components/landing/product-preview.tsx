import { ArrowDown } from "lucide-react"
import { AAPL_SAMPLE_NOTE, AAPL_SNAPSHOT } from "@/components/landing/aapl-snapshot"

function formatUsd(value: number): string {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value)
}

/** Same market-cap shape as the research dashboard: 5.10T, no currency symbol. */
function formatMarketCap(value: number): string {
    return `${(value / 1e12).toFixed(2)}T`
}

const STATS = [
    { label: "Market cap", value: formatMarketCap(AAPL_SNAPSHOT.marketCap) },
    { label: "52-week high", value: formatUsd(AAPL_SNAPSHOT.fiftyTwoWeekHigh) },
    { label: "52-week low", value: formatUsd(AAPL_SNAPSHOT.fiftyTwoWeekLow) },
    { label: "P/E", value: AAPL_SNAPSHOT.trailingPE.toFixed(2) },
] as const

const TODAY = [
    "Latest price and daily change",
    "Market cap and 52-week range",
    "Ratios, when the data provider has them",
] as const

export function ProductPreview() {
    const changePercent = (Math.abs(AAPL_SNAPSHOT.changePercent) * 100).toFixed(2)

    return (
        <figure aria-label="Static Apple sample of the research dashboard. Figures are a dated market close, not a live quote.">
            <div className="rounded-3xl border border-border bg-background/40 p-3 sm:p-4 backdrop-blur-md">
                <div className="glass rounded-xl shadow-lg p-6 md:p-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                            Dashboard preview
                        </p>
                        <p className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{AAPL_SNAPSHOT.symbol}</p>
                        <p className="text-muted-foreground text-lg">{AAPL_SNAPSHOT.name}</p>
                    </div>
                    <div className="sm:text-right">
                        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                            Latest price
                        </p>
                        <p className="text-3xl font-mono font-bold sm:text-4xl">{formatUsd(AAPL_SNAPSHOT.price)}</p>
                        <p className="flex items-center gap-1 text-sm font-medium text-red-500 sm:justify-end">
                            <ArrowDown className="h-4 w-4" aria-hidden="true" />
                            <span>
                                {formatUsd(Math.abs(AAPL_SNAPSHOT.change))} ({changePercent}%)
                            </span>
                        </p>
                    </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {STATS.map((stat) => (
                        <div key={stat.label} className="glass p-4 rounded-xl flex flex-col items-start justify-center">
                            <span className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
                                {stat.label}
                            </span>
                            <span className="text-lg font-mono font-bold mt-1 text-foreground/90">{stat.value}</span>
                        </div>
                    ))}
                </div>

                <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <div className="glass rounded-xl p-6">
                        <h3 className="font-semibold">On this screen today</h3>
                        <ul className="mt-4 space-y-2 text-sm leading-relaxed text-muted-foreground">
                            {TODAY.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    </div>
                    <div className="glass rounded-xl p-6">
                        <h3 className="font-semibold">Recommendations</h3>
                        <p className="mt-4 font-mono text-sm font-semibold uppercase tracking-widest">Coming</p>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                            Not shown yet. Plutox does not make a buy or sell call.
                        </p>
                    </div>
                </div>
            </div>
            <figcaption className="mt-4 text-sm leading-relaxed text-muted-foreground">
                {AAPL_SAMPLE_NOTE} Not a live quote and not a performance claim.
            </figcaption>
        </figure>
    )
}
