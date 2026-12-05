import { formatOutput } from "./formatOutput"

/** Wait after the last keystroke before asking for a quote. */
export const TICKER_DEBOUNCE_MS = 500

export function normalizeTicker(raw: string): string {
    return raw.trim().toUpperCase()
}

export interface SpotQuote {
    symbol: string
    name?: string
    price: number
    currency?: string
    /** ISO time of the print, when Yahoo provides one. */
    asOf?: string | null
    timeZone?: string | null
}

export function formatQuoteTime(iso: string, timeZone = "UTC"): string {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return iso
    const zone = timeZone.trim() || "UTC"
    try {
        return new Intl.DateTimeFormat("en-GB", {
            timeZone: zone,
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
            timeZoneName: "short",
        }).format(date)
    } catch {
        return new Intl.DateTimeFormat("en-GB", {
            timeZone: "UTC",
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
            timeZoneName: "short",
        }).format(date)
    }
}

export function spotNote(quote: SpotQuote): string {
    const price = formatOutput(quote.price)
    const when = quote.asOf ? formatQuoteTime(quote.asOf, quote.timeZone ?? "UTC") : null
    return when
        ? `${quote.symbol} last price ${price}, as of ${when}`
        : `${quote.symbol} last price ${price}`
}

/**
 * One in-flight quote at a time. Starting a lookup aborts the previous one,
 * and only the newest generation is allowed to change the price.
 */
export class TickerLookupQueue {
    private generation = 0
    private controller: AbortController | null = null

    start(): { generation: number; signal: AbortSignal } {
        this.controller?.abort()
        this.controller = new AbortController()
        this.generation += 1
        return { generation: this.generation, signal: this.controller.signal }
    }

    isCurrent(generation: number): boolean {
        return generation === this.generation
    }
}
