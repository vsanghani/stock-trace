import { NextResponse } from "next/server"
import YahooFinance from "yahoo-finance2"

const yahooFinance = new YahooFinance({ suppressNotices: ["yahooSurvey"] })

const TICKER = /^[A-Za-z0-9.\-^]{1,12}$/

/**
 * Latest spot price only. Public so the options calculator can prefill a
 * ticker without a session. No fundamentals and no paid data source.
 */
export async function GET(request: Request) {
    const ticker = new URL(request.url).searchParams.get("ticker")?.trim() ?? ""

    if (!TICKER.test(ticker)) {
        return NextResponse.json({ error: "A ticker symbol is required" }, { status: 400 })
    }

    try {
        const quote = await yahooFinance.quote(ticker.toUpperCase())
        const price = quote.regularMarketPrice
        if (typeof price !== "number" || !Number.isFinite(price)) {
            return NextResponse.json({ error: `No price for ${ticker.toUpperCase()}` }, { status: 404 })
        }

        return NextResponse.json({
            symbol: quote.symbol ?? ticker.toUpperCase(),
            name: quote.shortName || quote.longName || ticker.toUpperCase(),
            price,
            currency: quote.currency || "USD",
        })
    } catch (error) {
        console.error(`Spot lookup failed for ${ticker}:`, error)
        return NextResponse.json({ error: `No price for ${ticker.toUpperCase()}` }, { status: 404 })
    }
}
