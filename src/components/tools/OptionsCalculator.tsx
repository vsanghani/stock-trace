"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"

import { priceOption } from "@/lib/finance/optionCalculator"
import type { OptionType } from "@/lib/finance"

const GREEK_HELP = {
    delta: "How much the option price moves when the underlying moves by 1.",
    gamma: "How much delta changes when the underlying moves by 1.",
    thetaDay: "How much value the option loses in one calendar day, all else equal.",
    thetaYear: "The same decay expressed over a 365-day year.",
    vega: "How much the price moves when volatility rises by 1 percentage point.",
    rho: "How much the price moves when the risk-free rate rises by 1 percentage point.",
} as const

function Field({
    label,
    hint,
    children,
}: {
    label: string
    hint?: string
    children: React.ReactNode
}) {
    return (
        <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {label}
                {hint ? <Help text={hint} /> : null}
            </span>
            {children}
        </label>
    )
}

function Help({ text }: { text: string }) {
    return (
        <span className="group relative inline-flex">
            <button
                type="button"
                aria-label={text}
                className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-border text-[10px] font-bold normal-case tracking-normal text-muted-foreground"
            >
                ?
            </button>
            <span
                role="tooltip"
                className="pointer-events-none invisible absolute left-1/2 top-full z-20 mt-1 w-56 -translate-x-1/2 rounded-lg border border-border bg-background px-2.5 py-2 text-left text-xs font-normal normal-case tracking-normal text-foreground shadow-lg group-focus-within:visible group-hover:visible"
            >
                {text}
            </span>
        </span>
    )
}

const inputClass =
    "h-11 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm outline-none focus:border-foreground"

export function OptionsCalculator() {
    const [type, setType] = React.useState<OptionType>("call")
    const [spot, setSpot] = React.useState("100")
    const [strike, setStrike] = React.useState("100")
    const [days, setDays] = React.useState("365")
    const [expiry, setExpiry] = React.useState("")
    const [rate, setRate] = React.useState("5")
    const [dividend, setDividend] = React.useState("0")
    const [vol, setVol] = React.useState("20")
    const [market, setMarket] = React.useState("")
    const [ticker, setTicker] = React.useState("")
    const [lookupNote, setLookupNote] = React.useState<string | null>(null)
    const [lookupError, setLookupError] = React.useState<string | null>(null)
    const [lookupLoading, setLookupLoading] = React.useState(false)

    const parsed = parseInputs({ type, spot, strike, days, rate, dividend, vol, market })
    const result = parsed.ok ? priceOption(parsed.value) : null

    function applyDays(nextDays: string) {
        setDays(nextDays)
        const n = Number(nextDays)
        if (!Number.isFinite(n) || n < 0) {
            setExpiry("")
            return
        }
        const date = new Date()
        date.setDate(date.getDate() + Math.round(n))
        setExpiry(date.toISOString().slice(0, 10))
    }

    function applyExpiry(next: string) {
        setExpiry(next)
        if (!next) return
        const end = new Date(`${next}T00:00:00`)
        const start = new Date()
        start.setHours(0, 0, 0, 0)
        const diff = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000))
        setDays(String(Math.max(0, diff)))
    }

    async function lookupSpot(event: React.FormEvent) {
        event.preventDefault()
        const symbol = ticker.trim()
        if (!symbol) return
        setLookupLoading(true)
        setLookupError(null)
        setLookupNote(null)
        try {
            const response = await fetch(`/api/quote?ticker=${encodeURIComponent(symbol)}`)
            const body = await response.json()
            if (!response.ok) throw new Error(body.error ?? "No price")
            setSpot(String(body.price))
            setLookupNote(`${body.symbol} · ${body.name} · ${formatMoney(body.price, body.currency)}`)
        } catch (cause) {
            setLookupError(cause instanceof Error ? cause.message : "No price")
        } finally {
            setLookupLoading(false)
        }
    }

    return (
        <div className="container mx-auto max-w-5xl px-4 py-10">
            <header className="max-w-2xl space-y-3">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Tools</p>
                <h1 className="text-4xl font-extrabold tracking-tighter">Options calculator</h1>
                <p className="text-muted-foreground leading-relaxed">
                    Black-Scholes-Merton price and Greeks for a European call or put. Defaults are the textbook case:
                    spot 100, strike 100, one year, 5% rate, no dividend, 20% volatility.
                </p>
            </header>

            <div className="mt-8 grid gap-6 lg:grid-cols-2">
                <form className="glass space-y-5 rounded-2xl p-5 sm:p-6" onSubmit={lookupSpot}>
                    <div className="grid grid-cols-2 gap-2">
                        {(["call", "put"] as const).map((choice) => (
                            <button
                                key={choice}
                                type="button"
                                aria-pressed={type === choice}
                                onClick={() => setType(choice)}
                                className={`h-11 rounded-lg border text-sm font-semibold capitalize ${
                                    type === choice
                                        ? "border-foreground bg-foreground text-background"
                                        : "border-border text-muted-foreground"
                                }`}
                            >
                                {choice}
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                            value={ticker}
                            onChange={(event) => setTicker(event.target.value)}
                            placeholder="Ticker, e.g. AAPL"
                            aria-label="Ticker"
                            className={inputClass}
                        />
                        <button
                            type="submit"
                            disabled={lookupLoading || ticker.trim() === ""}
                            className="h-11 shrink-0 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                        >
                            {lookupLoading ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : "Use spot"}
                        </button>
                    </div>
                    {lookupNote ? <p className="text-sm text-muted-foreground">{lookupNote}</p> : null}
                    {lookupError ? <p className="text-sm text-red-500">{lookupError}</p> : null}

                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Underlying price">
                            <input value={spot} onChange={(e) => setSpot(e.target.value)} inputMode="decimal" className={inputClass} />
                        </Field>
                        <Field label="Strike">
                            <input value={strike} onChange={(e) => setStrike(e.target.value)} inputMode="decimal" className={inputClass} />
                        </Field>
                        <Field label="Days to expiry">
                            <input value={days} onChange={(e) => applyDays(e.target.value)} inputMode="numeric" className={inputClass} />
                        </Field>
                        <Field label="Expiry date">
                            <input type="date" value={expiry} onChange={(e) => applyExpiry(e.target.value)} className={inputClass} />
                        </Field>
                        <Field label="Risk-free rate %" hint="Annual continuously compounded rate. 5 means 5%.">
                            <input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" className={inputClass} />
                        </Field>
                        <Field label="Dividend yield %" hint="Continuous dividend yield. 0 means none.">
                            <input value={dividend} onChange={(e) => setDividend(e.target.value)} inputMode="decimal" className={inputClass} />
                        </Field>
                        <Field label="Volatility %" hint="Annualised volatility. 20 means 20%.">
                            <input value={vol} onChange={(e) => setVol(e.target.value)} inputMode="decimal" className={inputClass} />
                        </Field>
                        <Field label="Market price" hint="Optional. Used only to solve implied volatility.">
                            <input value={market} onChange={(e) => setMarket(e.target.value)} inputMode="decimal" placeholder="Optional" className={inputClass} />
                        </Field>
                    </div>
                    {!parsed.ok ? <p className="text-sm text-red-500">{parsed.message}</p> : null}
                </form>

                <section className="space-y-4" aria-live="polite">
                    <div className="glass rounded-2xl p-5 sm:p-6">
                        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Theoretical price</p>
                        <p className="mt-2 font-mono text-4xl font-bold">{result ? formatNumber(result.price) : "—"}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <Metric label="Delta" value={result?.delta} help={GREEK_HELP.delta} digits={4} />
                        <Metric label="Gamma" value={result?.gamma} help={GREEK_HELP.gamma} digits={5} />
                        <Metric label="Theta / day" value={result?.thetaPerDay} help={GREEK_HELP.thetaDay} digits={5} />
                        <Metric label="Theta / year" value={result?.thetaPerYear} help={GREEK_HELP.thetaYear} digits={4} />
                        <Metric label="Vega / 1%" value={result?.vega} help={GREEK_HELP.vega} digits={5} />
                        <Metric label="Rho / 1%" value={result?.rho} help={GREEK_HELP.rho} digits={4} />
                    </div>
                    <div className="glass rounded-2xl p-5 sm:p-6">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                            Implied volatility
                            <Help text="Newton-Raphson on the model price, with bisection if the slope vanishes. No solution when the quote is below intrinsic value or beyond the model range." />
                        </p>
                        <p className="mt-2 font-mono text-2xl font-bold">
                            {result?.impliedVolatility != null ? `${(result.impliedVolatility * 100).toFixed(2)}%` : "—"}
                        </p>
                        {result?.impliedVolatilityNote ? (
                            <p className="mt-2 text-sm text-muted-foreground">{result.impliedVolatilityNote}</p>
                        ) : (
                            <p className="mt-2 text-sm text-muted-foreground">Enter a market price to solve for volatility.</p>
                        )}
                    </div>
                </section>
            </div>

            <p className="mt-8 max-w-3xl text-xs leading-relaxed text-muted-foreground">
                Educational only, not financial advice. This is a European Black-Scholes-Merton model with constant
                volatility. It is not a quote, a recommendation, or a prediction of what an option will be worth.
            </p>
        </div>
    )
}

function Metric({
    label,
    value,
    help,
    digits,
}: {
    label: string
    value: number | undefined
    help: string
    digits: number
}) {
    return (
        <div className="glass rounded-xl p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {label}
                <Help text={help} />
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">{value == null ? "—" : value.toFixed(digits)}</p>
        </div>
    )
}

function formatNumber(value: number): string {
    return value.toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 })
}

function formatMoney(value: number, currency: string): string {
    try {
        return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value)
    } catch {
        return value.toFixed(2)
    }
}

function parseInputs(raw: {
    type: OptionType
    spot: string
    strike: string
    days: string
    rate: string
    dividend: string
    vol: string
    market: string
}): { ok: true; value: Parameters<typeof priceOption>[0] } | { ok: false; message: string } {
    const spot = Number(raw.spot)
    const strike = Number(raw.strike)
    const days = Number(raw.days)
    const rate = Number(raw.rate)
    const dividend = Number(raw.dividend)
    const vol = Number(raw.vol)
    if (![spot, strike, days, rate, dividend, vol].every(Number.isFinite)) {
        return { ok: false, message: "Enter a number in every field." }
    }
    if (spot <= 0 || strike <= 0) return { ok: false, message: "Price and strike must be above zero." }
    if (days < 0) return { ok: false, message: "Days to expiry cannot be negative." }
    if (vol < 0) return { ok: false, message: "Volatility cannot be negative." }

    const market = raw.market.trim()
    const marketPrice = market === "" ? null : Number(market)
    if (marketPrice != null && (!Number.isFinite(marketPrice) || marketPrice < 0)) {
        return { ok: false, message: "Market price must be zero or positive." }
    }

    return {
        ok: true,
        value: {
            type: raw.type,
            spot,
            strike,
            daysToExpiry: days,
            riskFreeRate: rate / 100,
            dividendYield: dividend / 100,
            volatility: vol / 100,
            marketPrice,
        },
    }
}

