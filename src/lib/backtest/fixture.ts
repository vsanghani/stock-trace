import type { DailyBar } from "./engine"
import demoEquity from "./fixtures/demo-equity.json"

/**
 * Checked-in sample path for the proof of concept.
 *
 * 510 weekday closes starting 2022-01-03: 260 rising sessions, 90 declining,
 * then 160 recovering. Prices are generated once and committed; the backtest
 * never fetches them.
 */
export const DEMO_SYMBOL = demoEquity.symbol
export const DEMO_FIXTURE_LABEL = demoEquity.label
export const DEMO_FIXTURE_DESCRIPTION = demoEquity.description
export const DEMO_BARS: DailyBar[] = demoEquity.bars
