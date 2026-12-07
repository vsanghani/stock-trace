import { NextResponse } from "next/server"
import YahooFinance from "yahoo-finance2"

import {
    QUOTE_FIELDS,
    createInflightGate,
    resolveQuoteQuery,
    type QuoteHttpResult,
    type QuoteLookup,
} from "@/lib/quotes/market-quote"

const yahooFinance = new YahooFinance({ suppressNotices: ["yahooSurvey"] })

const lookup: QuoteLookup = {
    quote(symbols) {
        if (symbols.length === 1) {
            return yahooFinance.quote(symbols[0], { fields: [...QUOTE_FIELDS] })
        }
        return yahooFinance.quote(symbols, { fields: [...QUOTE_FIELDS] })
    },
}

const gate = createInflightGate<QuoteHttpResult>()

export const dynamic = "force-dynamic"

/**
 * Latest Yahoo quotes. `?ticker=` stays the single-symbol shape the options
 * calculator reads. `?tickers=AAPL,BHP.AX` returns a batch for the lab board.
 */
export async function GET(request: Request) {
    const url = new URL(request.url)
    const key = url.searchParams.toString()
    try {
        const result = await gate(key, () => resolveQuoteQuery(url.searchParams, lookup))
        return NextResponse.json(result.body, {
            status: result.status,
            headers: { "Cache-Control": "no-store" },
        })
    } catch (error) {
        console.error("Spot lookup failed:", error)
        const ticker = url.searchParams.get("ticker")?.trim().toUpperCase() || "ticker"
        return NextResponse.json(
            { error: `No price for ${ticker}` },
            { status: 404, headers: { "Cache-Control": "no-store" } }
        )
    }
}
