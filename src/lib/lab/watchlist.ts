import { MAX_QUOTE_BATCH, normalizeSymbol } from "@/lib/quotes/market-quote"

export const WATCHLIST_STORAGE_KEY = "plutox.lab.perspective.watchlist"

export const MAX_WATCHLIST = MAX_QUOTE_BATCH

/** US names mixed with ASX listings. Kept in the 15–20 range. */
export const DEFAULT_WATCHLIST = [
    "AAPL",
    "MSFT",
    "NVDA",
    "TSLA",
    "AMZN",
    "GOOGL",
    "META",
    "SPY",
    "JPM",
    "NFLX",
    "AMD",
    "BHP.AX",
    "CBA.AX",
    "CSL.AX",
    "WBC.AX",
    "FMG.AX",
    "WOW.AX",
    "TLS.AX",
] as const

function uniqueSymbols(values: unknown[]): string[] {
    const symbols: string[] = []
    const seen = new Set<string>()
    for (const value of values) {
        if (typeof value !== "string") continue
        const symbol = normalizeSymbol(value)
        if (!symbol || seen.has(symbol)) continue
        seen.add(symbol)
        symbols.push(symbol)
        if (symbols.length >= MAX_WATCHLIST) break
    }
    return symbols
}

export function parseWatchlist(raw: string | null): string[] {
    if (!raw) return [...DEFAULT_WATCHLIST]
    try {
        const parsed = JSON.parse(raw) as unknown
        if (!Array.isArray(parsed)) return [...DEFAULT_WATCHLIST]
        const symbols = uniqueSymbols(parsed)
        return symbols.length > 0 ? symbols : [...DEFAULT_WATCHLIST]
    } catch {
        return [...DEFAULT_WATCHLIST]
    }
}

export function serializeWatchlist(symbols: string[]): string {
    return JSON.stringify(uniqueSymbols(symbols))
}

export function addWatchSymbol(
    symbols: string[],
    raw: string
): { symbols: string[]; error: string | null } {
    const symbol = normalizeSymbol(raw)
    if (!symbol) {
        return { symbols, error: "Enter a ticker such as AAPL or BHP.AX." }
    }
    if (symbols.includes(symbol)) {
        return { symbols, error: `${symbol} is already on the list.` }
    }
    if (symbols.length >= MAX_WATCHLIST) {
        return { symbols, error: `The list holds ${MAX_WATCHLIST} tickers.` }
    }
    return { symbols: [...symbols, symbol], error: null }
}

export function removeWatchSymbol(symbols: string[], symbol: string): string[] {
    return symbols.filter((item) => item !== symbol)
}
