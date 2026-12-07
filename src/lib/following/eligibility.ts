export const ALLOWED_QUOTE_TYPES = ["EQUITY", "ETF"] as const

export type InstrumentQuote = {
    symbol: string
    quoteType: string
    price: number
    averageDailyVolume: number | null
    currency: string
    asOf: string
}

export type WithholdReason = "type" | "volume" | "price" | "currency" | "missing"

export type Eligibility =
    | { ok: true; dollarVolume: number }
    | { ok: false; reason: WithholdReason }

export function averageDollarVolume(quote: Pick<InstrumentQuote, "price" | "averageDailyVolume">): number | null {
    if (quote.averageDailyVolume == null || !Number.isFinite(quote.averageDailyVolume) || quote.averageDailyVolume < 0) {
        return null
    }
    if (!Number.isFinite(quote.price) || quote.price <= 0) return null
    return quote.averageDailyVolume * quote.price
}

export function classifyInstrument(quote: InstrumentQuote | null, minDollarVolume: number): Eligibility {
    if (!quote) return { ok: false, reason: "missing" }
    if (!Number.isFinite(quote.price) || quote.price <= 0) return { ok: false, reason: "price" }
    if (quote.currency.toUpperCase() !== "USD") return { ok: false, reason: "currency" }
    if (!ALLOWED_QUOTE_TYPES.includes(quote.quoteType.toUpperCase() as (typeof ALLOWED_QUOTE_TYPES)[number])) {
        return { ok: false, reason: "type" }
    }
    const dollarVolume = averageDollarVolume(quote)
    if (dollarVolume == null) return { ok: false, reason: "volume" }
    if (dollarVolume < minDollarVolume) return { ok: false, reason: "volume" }
    return { ok: true, dollarVolume }
}

export type YahooQuoteLike = {
    symbol?: string
    quoteType?: string
    regularMarketPrice?: number
    averageDailyVolume?: number
    currency?: string
    regularMarketTime?: Date | number | string | null
}

export function instrumentFromQuote(fallbackSymbol: string, quote: YahooQuoteLike | null, now: Date): InstrumentQuote | null {
    if (!quote || typeof quote.regularMarketPrice !== "number" || !Number.isFinite(quote.regularMarketPrice)) {
        return null
    }
    if (quote.regularMarketPrice <= 0) return null
    const volume =
        typeof quote.averageDailyVolume === "number" && Number.isFinite(quote.averageDailyVolume)
            ? quote.averageDailyVolume
            : null
    let asOf = now.toISOString()
    if (quote.regularMarketTime instanceof Date && !Number.isNaN(quote.regularMarketTime.getTime())) {
        asOf = quote.regularMarketTime.toISOString()
    } else if (typeof quote.regularMarketTime === "number" || typeof quote.regularMarketTime === "string") {
        const parsed = new Date(quote.regularMarketTime)
        if (!Number.isNaN(parsed.getTime())) asOf = parsed.toISOString()
    }
    return {
        symbol: (quote.symbol || fallbackSymbol).trim().toUpperCase(),
        quoteType: (quote.quoteType || "").trim().toUpperCase(),
        price: quote.regularMarketPrice,
        averageDailyVolume: volume,
        currency: (quote.currency || "USD").trim().toUpperCase(),
        asOf,
    }
}

export function normalizeSymbol(raw: string): string | null {
    const symbol = raw.trim().toUpperCase()
    if (!/^[A-Z][A-Z0-9.]{0,9}$/.test(symbol)) return null
    return symbol
}
