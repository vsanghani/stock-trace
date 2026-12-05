"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"

import { priceOption } from "@/lib/finance/optionCalculator"
import type { OptionType } from "@/lib/finance"
import { HelpButton, HelpPanel, useSingleHelp } from "@/components/tools/CalculatorHelp"
import { formatOutput } from "@/components/tools/formatOutput"
import type { HelpId } from "@/components/tools/helpCopy"
import {
    TICKER_DEBOUNCE_MS,
    TickerLookupQueue,
    normalizeTicker,
    spotNote,
    type SpotQuote,
} from "@/components/tools/tickerLookup"

function Field({
    id,
    label,
    help,
    children,
}: {
    id?: HelpId
    label: string
    help?: HelpControls
    children: React.ReactNode
}) {
    return (
        <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {label}
                {id && help ? (
                    <HelpButton
                        id={id}
                        label={label}
                        open={help.openId === id}
                        onToggle={help.toggle}
                    />
                ) : null}
            </span>
            {children}
        </label>
    )
}

interface HelpControls {
    openId: HelpId | null
    toggle: (id: HelpId, node: HTMLButtonElement) => void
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
    const help = useSingleHelp()
    const lookupQueue = React.useRef(new TickerLookupQueue())
    const lookupTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)

    const lookupSpot = React.useCallback(async (raw: string) => {
        const symbol = normalizeTicker(raw)
        if (!symbol) return

        const { generation, signal } = lookupQueue.current.start()
        setLookupLoading(true)
        setLookupError(null)

        try {
            const response = await fetch(`/api/quote?ticker=${encodeURIComponent(symbol)}`, { signal })
            const body = (await response.json()) as SpotQuote & { error?: string }
            if (!lookupQueue.current.isCurrent(generation)) return
            if (!response.ok || typeof body.price !== "number") {
                throw new Error(body.error ?? `No price for ${symbol}`)
            }
            setSpot(String(body.price))
            setLookupNote(spotNote({ ...body, symbol: body.symbol || symbol }))
            setLookupError(null)
        } catch (cause) {
            if (signal.aborted || !lookupQueue.current.isCurrent(generation)) return
            setLookupNote(null)
            setLookupError(
                cause instanceof Error && cause.message
                    ? cause.message
                    : "Could not fetch a price. The underlying price was left unchanged."
            )
        } finally {
            if (lookupQueue.current.isCurrent(generation)) setLookupLoading(false)
        }
    }, [])

    React.useEffect(() => {
        const symbol = normalizeTicker(ticker)
        if (!symbol) {
            setLookupLoading(false)
            return
        }
        lookupTimer.current = setTimeout(() => {
            void lookupSpot(symbol)
        }, TICKER_DEBOUNCE_MS)
        return () => {
            if (lookupTimer.current) clearTimeout(lookupTimer.current)
        }
    }, [ticker, lookupSpot])

    function lookupNow() {
        if (lookupTimer.current) clearTimeout(lookupTimer.current)
        void lookupSpot(ticker)
    }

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
                <form
                    className="glass space-y-5 rounded-2xl p-5 sm:p-6"
                    onSubmit={(event) => {
                        event.preventDefault()
                        lookupNow()
                    }}
                >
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

                    <div className="space-y-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Ticker</span>
                        <div className="relative">
                            <input
                                value={ticker}
                                onChange={(event) => setTicker(event.target.value.toUpperCase())}
                                onBlur={lookupNow}
                                placeholder="AAPL"
                                aria-label="Ticker"
                                aria-busy={lookupLoading}
                                autoCapitalize="characters"
                                autoCorrect="off"
                                spellCheck={false}
                                className={inputClass}
                            />
                            {lookupLoading ? (
                                <Loader2 className="pointer-events-none absolute right-3 top-3 h-4 w-4 animate-spin text-muted-foreground" />
                            ) : null}
                        </div>
                        {lookupLoading ? (
                            <p className="text-sm text-muted-foreground">Looking up {normalizeTicker(ticker)}…</p>
                        ) : null}
                        {lookupNote ? <p className="text-sm text-muted-foreground">{lookupNote}</p> : null}
                        {lookupError ? <p className="text-sm text-red-500">{lookupError}</p> : null}
                    </div>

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
                        <Field id="riskFreeRate" label="Risk-free rate %" help={help}>
                            <input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" className={inputClass} />
                        </Field>
                        <Field id="dividendYield" label="Dividend yield %" help={help}>
                            <input value={dividend} onChange={(e) => setDividend(e.target.value)} inputMode="decimal" className={inputClass} />
                        </Field>
                        <Field id="volatility" label="Volatility %" help={help}>
                            <input value={vol} onChange={(e) => setVol(e.target.value)} inputMode="decimal" className={inputClass} />
                        </Field>
                        <Field id="marketPrice" label="Market price" help={help}>
                            <input value={market} onChange={(e) => setMarket(e.target.value)} inputMode="decimal" placeholder="Optional" className={inputClass} />
                        </Field>
                    </div>
                    {!parsed.ok ? <p className="text-sm text-red-500">{parsed.message}</p> : null}
                </form>

                <section className="space-y-4" aria-live="polite">
                    <div className="glass rounded-2xl p-5 sm:p-6">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                            Theoretical price
                            <HelpButton
                                id="price"
                                label="Theoretical price"
                                open={help.openId === "price"}
                                onToggle={help.toggle}
                            />
                        </p>
                        <p className="mt-2 font-mono text-4xl font-bold">{result ? formatOutput(result.price) : "—"}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <Metric id="delta" label="Delta" value={result?.delta} help={help} />
                        <Metric id="gamma" label="Gamma" value={result?.gamma} help={help} />
                        <Metric id="thetaDay" label="Theta / day" value={result?.thetaPerDay} help={help} />
                        <Metric id="thetaYear" label="Theta / year" value={result?.thetaPerYear} help={help} />
                        <Metric id="vega" label="Vega / 1%" value={result?.vega} help={help} />
                        <Metric id="rho" label="Rho / 1%" value={result?.rho} help={help} />
                    </div>
                    <div className="glass rounded-2xl p-5 sm:p-6">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                            Implied volatility
                            <HelpButton
                                id="impliedVolatility"
                                label="Implied volatility"
                                open={help.openId === "impliedVolatility"}
                                onToggle={help.toggle}
                            />
                        </p>
                        <p className="mt-2 font-mono text-2xl font-bold">
                            {result?.impliedVolatility != null ? `${formatOutput(result.impliedVolatility * 100)}%` : "—"}
                        </p>
                        {result?.impliedVolatilityNote ? (
                            <p className="mt-2 text-sm text-muted-foreground">{result.impliedVolatilityNote}</p>
                        ) : (
                            <p className="mt-2 text-sm text-muted-foreground">Enter a market price to solve for volatility.</p>
                        )}
                    </div>
                </section>
            </div>

            <HelpPanel id={help.openId} anchor={help.anchor} />

            <p className="mt-8 max-w-3xl text-xs leading-relaxed text-muted-foreground">
                Educational only, not financial advice. This is a European Black-Scholes-Merton model with constant
                volatility. It is not a quote, a recommendation, or a prediction of what an option will be worth.
            </p>
        </div>
    )
}

function Metric({
    id,
    label,
    value,
    help,
}: {
    id: HelpId
    label: string
    value: number | undefined
    help: HelpControls
}) {
    return (
        <div className="glass rounded-xl p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {label}
                <HelpButton
                    id={id}
                    label={label}
                    open={help.openId === id}
                    onToggle={help.toggle}
                />
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">{value == null ? "—" : formatOutput(value)}</p>
        </div>
    )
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

