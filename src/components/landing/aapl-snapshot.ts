/**
 * Static AAPL quote for the public landing preview.
 *
 * Fetched with yahoo-finance2 `quoteSummary` on 2 December 2026, while the
 * Nasdaq session was still premarket (`marketState: "PRE"`). The last
 * official print is the prior regular-session close:
 * `regularMarketTime` 2026-12-01T21:00:01.000Z, which is 4:00 p.m. in
 * `exchangeTimezoneName` America/New_York. The daily bar for that session
 * closes at 351.19.
 *
 * The landing page does not call Yahoo. Refresh this object when the sample
 * should move to a newer close.
 */
export const AAPL_SNAPSHOT = {
    symbol: "AAPL",
    name: "Apple Inc.",
    currency: "USD",
    price: 351.19,
    change: -2.81,
    /** Decimal, matching quoteSummary. The dashboard multiplies by 100. */
    changePercent: -0.0079378495,
    marketCap: 5_103_557_279_744,
    fiftyTwoWeekHigh: 360.83,
    fiftyTwoWeekLow: 243.42,
    trailingPE: 39.415264,
    asOf: "1 December 2026, 4:00 p.m. America/New_York",
} as const

export const AAPL_SAMPLE_NOTE =
    `Sample data: AAPL prices as of ${AAPL_SNAPSHOT.asOf} (US market close).`
