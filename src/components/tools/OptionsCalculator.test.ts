import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { OptionsCalculator } from "./OptionsCalculator"

describe("OptionsCalculator", () => {
    it("shows the textbook call price and the advice line", () => {
        const html = renderToStaticMarkup(createElement(OptionsCalculator))

        expect(html).toContain("Options calculator")
        expect(html).toContain("10.4506")
        expect(html).toContain("0.6368")
        expect(html).toContain("Educational only, not financial advice")
        expect(html).toContain("Implied volatility")
        expect(html).not.toContain("Vertex")
    })
})
