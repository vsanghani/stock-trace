import { fixtureQuote } from "@/lib/following/fixtures"
import { instrumentFromQuote, type InstrumentQuote } from "@/lib/following/eligibility"

export interface PriceSource {
    lookup(symbol: string): Promise<InstrumentQuote | null>
}

export class FixturePriceSource implements PriceSource {
    async lookup(symbol: string): Promise<InstrumentQuote | null> {
        return fixtureQuote(symbol.toUpperCase())
    }
}

export class YahooPriceSource implements PriceSource {
    constructor(private readonly now: Date = new Date()) {}

    async lookup(symbol: string): Promise<InstrumentQuote | null> {
        const YahooFinance = (await import("yahoo-finance2")).default
        const yahoo = new YahooFinance({ suppressNotices: ["yahooSurvey"] })
        try {
            const quote = await yahoo.quote(symbol)
            return instrumentFromQuote(symbol, quote, this.now)
        } catch {
            return null
        }
    }
}
