import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import BacktestPage from "./page"

describe("BacktestPage", () => {
    it("shows fixture results, the equity table, and the advice line", () => {
        const html = renderToStaticMarkup(BacktestPage())

        expect(html).toContain("Sample historical fixture")
        expect(html).toContain("not a live market feed")
        expect(html).toContain("This is general information and not financial advice.")
        expect(html).toContain("DEMO")
        expect(html).toContain("Total return")
        expect(html).toContain("Final value")
        expect(html).toContain("Max drawdown")
        expect(html).toContain("Trades")
        expect(html).toContain("Equity curve")
        expect(html).toContain("Buy and hold")
        expect(html).toContain("$10,000.00")
        expect(html).toContain("0.1%")
    })
})
