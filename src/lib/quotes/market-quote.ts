/**
 * Spot quotes from the same Yahoo `quote()` call `/api/quote` already uses.
 * No other provider. `regularMarketChangePercent` is a percent point
 * (-0.28 means -0.28%), not a fraction.
 */

export const TICKER = /^[A-Za-z0-9.\-^]{1,12}$/

/** Matches the watchlist cap so one poll is one Yahoo request. */
export const MAX_QUOTE_BATCH = 25

export const QUOTE_FIELDS = [
    "symbol",
    "shortName",
    "longName",
    "fullExchangeName",
    "exchange",
    "currency",
    "regularMarketPrice",
    "regularMarketChange",
    "regularMarketChangePercent",
    "regularMarketDayHigh",
    "regularMarketDayLow",
    "regularMarketVolume",
    "marketCap",
    "regularMarketTime",
    "exchangeTimezoneName",
] as const

export interface MarketQuote {
    symbol: string
    name: string
    exchange: string
    currency: string
    price: number
    change: number | null
    changePct: number | null
    dayHigh: number | null
    dayLow: number | null
    volume: number | null
    /** Absent for some instruments, including SPY on this feed. */
    marketCap: number | null
    asOf: string | null
    timeZone: string
}

export interface QuoteError {
    symbol: string
    error: string
}

export interface QuoteBatch {
    quotes: MarketQuote[]
    errors: QuoteError[]
    fetchedAt: string
}

export interface YahooQuoteFields {
    symbol?: string
    shortName?: string
    longName?: string
    fullExchangeName?: string
    exchange?: string
    currency?: string
    regularMarketPrice?: number
    regularMarketChange?: number
    regularMarketChangePercent?: number
    regularMarketDayHigh?: number
    regularMarketDayLow?: number
    regularMarketVolume?: number
    marketCap?: number
    regularMarketTime?: Date | string | number
    exchangeTimezoneName?: string
}

export interface QuoteLookup {
    quote(symbols: string[]): Promise<unknown>
}

export function isTicker(value: string): boolean {
    return TICKER.test(value)
}

export function normalizeSymbol(raw: string): string | null {
    const symbol = raw.trim().toUpperCase()
    return isTicker(symbol) ? symbol : null
}

export function parseTickerList(raw: string): { symbols: string[]; invalid: string[] } {
    const symbols: string[] = []
    const invalid: string[] = []
    const seen = new Set<string>()

    for (const part of raw.split(",")) {
        const token = part.trim()
        if (!token) continue
        const symbol = normalizeSymbol(token)
        if (!symbol) {
            invalid.push(token.toUpperCase())
            continue
        }
        if (seen.has(symbol)) continue
        seen.add(symbol)
        symbols.push(symbol)
    }

    return { symbols, invalid }
}

function finite(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value) ? value : null
}

export function quoteTimestamp(value: Date | string | number | undefined): string | null {
    if (value === undefined || value === null) return null
    const date =
        value instanceof Date
            ? value
            : typeof value === "number" || typeof value === "string"
              ? new Date(value)
              : null
    if (!date || Number.isNaN(date.getTime())) return null
    return date.toISOString()
}

/** Map one Yahoo quote. Returns null when there is no finite last price. */
export function mapYahooQuote(quote: YahooQuoteFields, fallbackSymbol: string): MarketQuote | null {
    const price = finite(quote.regularMarketPrice)
    if (price === null) return null

    const symbol = normalizeSymbol(quote.symbol ?? fallbackSymbol) ?? fallbackSymbol.toUpperCase()
    const name = quote.shortName || quote.longName || symbol

    return {
        symbol,
        name,
        exchange: quote.fullExchangeName || quote.exchange || "",
        currency: quote.currency || "USD",
        price,
        change: finite(quote.regularMarketChange),
        changePct: finite(quote.regularMarketChangePercent),
        dayHigh: finite(quote.regularMarketDayHigh),
        dayLow: finite(quote.regularMarketDayLow),
        volume: finite(quote.regularMarketVolume),
        marketCap: finite(quote.marketCap),
        asOf: quoteTimestamp(quote.regularMarketTime),
        timeZone: quote.exchangeTimezoneName || "UTC",
    }
}

/** Fields the options calculator already reads, plus the board columns. */
export function toPublicQuote(quote: MarketQuote) {
    return {
        symbol: quote.symbol,
        name: quote.name,
        price: quote.price,
        currency: quote.currency,
        asOf: quote.asOf,
        timeZone: quote.timeZone,
        exchange: quote.exchange,
        change: quote.change,
        changePct: quote.changePct,
        dayHigh: quote.dayHigh,
        dayLow: quote.dayLow,
        volume: quote.volume,
        marketCap: quote.marketCap,
    }
}

export function quoteErrorMessage(symbol: string, error: unknown): string {
    const message = error instanceof Error ? error.message : ""
    if (/429|too many requests|rate limit/i.test(message)) {
        return `Rate limited while loading ${symbol}`
    }
    return `No price for ${symbol}`
}

function asQuoteList(raw: unknown): YahooQuoteFields[] {
    if (Array.isArray(raw)) return raw as YahooQuoteFields[]
    if (raw && typeof raw === "object") return [raw as YahooQuoteFields]
    return []
}

function assemble(symbols: string[], raw: unknown, failures: QuoteError[]): QuoteBatch {
    const bySymbol = new Map<string, MarketQuote>()
    for (const item of asQuoteList(raw)) {
        const fallback = item.symbol ?? ""
        const mapped = mapYahooQuote(item, fallback)
        if (mapped) bySymbol.set(mapped.symbol, mapped)
    }

    const quotes: MarketQuote[] = []
    const errors = [...failures]
    for (const symbol of symbols) {
        const quote = bySymbol.get(symbol)
        if (quote) quotes.push(quote)
        else errors.push({ symbol, error: `No price for ${symbol}` })
    }

    return { quotes, errors, fetchedAt: new Date().toISOString() }
}

async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
    const results = new Array<R>(items.length)
    let next = 0
    async function worker() {
        while (next < items.length) {
            const index = next
            next += 1
            results[index] = await fn(items[index])
        }
    }
    const workers = Math.min(limit, items.length)
    await Promise.all(Array.from({ length: workers }, () => worker()))
    return results
}

/**
 * One Yahoo round-trip for the whole list. A thrown batch falls back to
 * per-symbol lookups so one bad ticker does not blank the board.
 */
export async function loadMarketQuotes(symbols: string[], lookup: QuoteLookup): Promise<QuoteBatch> {
    if (symbols.length === 0) {
        return { quotes: [], errors: [], fetchedAt: new Date().toISOString() }
    }

    try {
        const raw = await lookup.quote(symbols)
        return assemble(symbols, raw, [])
    } catch (batchError) {
        const rows = await mapPool(symbols, 4, async (symbol) => {
            try {
                const raw = await lookup.quote([symbol])
                return assemble([symbol], raw, [])
            } catch (error) {
                return {
                    quotes: [],
                    errors: [{ symbol, error: quoteErrorMessage(symbol, error) }],
                    fetchedAt: new Date().toISOString(),
                } satisfies QuoteBatch
            }
        })

        const quotes = rows.flatMap((row) => row.quotes)
        const errors = rows.flatMap((row) => row.errors)
        if (quotes.length === 0 && errors.length === 0) {
            return {
                quotes: [],
                errors: symbols.map((symbol) => ({
                    symbol,
                    error: quoteErrorMessage(symbol, batchError),
                })),
                fetchedAt: new Date().toISOString(),
            }
        }
        return { quotes, errors, fetchedAt: new Date().toISOString() }
    }
}

function coercePublicQuote(value: unknown): MarketQuote | null {
    if (!value || typeof value !== "object") return null
    const quote = value as Partial<MarketQuote>
    if (typeof quote.symbol !== "string" || !isTicker(quote.symbol)) return null
    if (typeof quote.price !== "number" || !Number.isFinite(quote.price)) return null
    return {
        symbol: quote.symbol,
        name: typeof quote.name === "string" && quote.name ? quote.name : quote.symbol,
        exchange: typeof quote.exchange === "string" ? quote.exchange : "",
        currency: typeof quote.currency === "string" && quote.currency ? quote.currency : "USD",
        price: quote.price,
        change: finite(quote.change),
        changePct: finite(quote.changePct),
        dayHigh: finite(quote.dayHigh),
        dayLow: finite(quote.dayLow),
        volume: finite(quote.volume),
        marketCap: finite(quote.marketCap),
        asOf: typeof quote.asOf === "string" ? quote.asOf : null,
        timeZone: typeof quote.timeZone === "string" && quote.timeZone ? quote.timeZone : "UTC",
    }
}

/** Parse the JSON `/api/quote?tickers=` returns. A single-quote error body becomes one error. */
export function readQuoteBatch(body: unknown): QuoteBatch {
    const now = new Date().toISOString()
    if (!body || typeof body !== "object") {
        return { quotes: [], errors: [{ symbol: "", error: "No prices returned" }], fetchedAt: now }
    }
    const record = body as {
        quotes?: unknown
        errors?: unknown
        fetchedAt?: unknown
        error?: unknown
    }
    const fetchedAt = typeof record.fetchedAt === "string" ? record.fetchedAt : now
    if (typeof record.error === "string" && !Array.isArray(record.quotes)) {
        return { quotes: [], errors: [{ symbol: "", error: record.error }], fetchedAt }
    }
    const quotes = Array.isArray(record.quotes)
        ? record.quotes.flatMap((item) => {
              const quote = coercePublicQuote(item)
              return quote ? [quote] : []
          })
        : []
    const errors = Array.isArray(record.errors)
        ? record.errors.flatMap((item) => {
              if (!item || typeof item !== "object") return []
              const error = item as { symbol?: unknown; error?: unknown }
              if (typeof error.error !== "string") return []
              return [{ symbol: typeof error.symbol === "string" ? error.symbol : "", error: error.error }]
          })
        : []
    return { quotes, errors, fetchedAt }
}

export function createInflightGate<T = QuoteBatch>() {
    const inflight = new Map<string, Promise<T>>()
    return function gate(key: string, load: () => Promise<T>): Promise<T> {
        const existing = inflight.get(key)
        if (existing) return existing
        const pending = load().finally(() => {
            if (inflight.get(key) === pending) inflight.delete(key)
        })
        inflight.set(key, pending)
        return pending
    }
}

export type QuoteHttpResult =
    | { status: 400; body: { error: string } }
    | { status: 404; body: { error: string } }
    | { status: 200; body: ReturnType<typeof toPublicQuote> | QuoteBatch }

export async function resolveQuoteQuery(
    searchParams: URLSearchParams,
    lookup: QuoteLookup
): Promise<QuoteHttpResult> {
    const tickers = searchParams.get("tickers")
    if (tickers !== null) {
        const { symbols, invalid } = parseTickerList(tickers)
        if (symbols.length === 0) {
            return { status: 400, body: { error: "A ticker symbol is required" } }
        }
        if (symbols.length > MAX_QUOTE_BATCH) {
            return { status: 400, body: { error: `Send at most ${MAX_QUOTE_BATCH} tickers` } }
        }
        const batch = await loadMarketQuotes(symbols, lookup)
        const invalidErrors = invalid.map((symbol) => ({
            symbol,
            error: `No price for ${symbol}`,
        }))
        return {
            status: 200,
            body: {
                quotes: batch.quotes.map(toPublicQuote),
                errors: [...invalidErrors, ...batch.errors],
                fetchedAt: batch.fetchedAt,
            },
        }
    }

    const ticker = searchParams.get("ticker")?.trim() ?? ""
    const symbol = normalizeSymbol(ticker)
    if (!symbol) {
        return { status: 400, body: { error: "A ticker symbol is required" } }
    }

    const batch = await loadMarketQuotes([symbol], lookup)
    const quote = batch.quotes[0]
    if (!quote) {
        return { status: 404, body: { error: `No price for ${symbol}` } }
    }
    return { status: 200, body: toPublicQuote(quote) }
}
