import { describe, expect, it } from "vitest"

import { blackScholesPrice } from "../blackScholes"
import { daysToYears, priceOption } from "../optionCalculator"

const textbook = {
    type: "call" as const,
    spot: 100,
    strike: 100,
    daysToExpiry: 365,
    riskFreeRate: 0.05,
    dividendYield: 0,
    volatility: 0.2,
}

describe("priceOption", () => {
    it("matches the textbook Black-Scholes call and put-call parity", () => {
        const call = priceOption(textbook)
        const put = priceOption({ ...textbook, type: "put" })
        const model = {
            type: "call" as const,
            spot: 100,
            strike: 100,
            timeToExpiry: 1,
            volatility: 0.2,
            riskFreeRate: 0.05,
            dividendYield: 0,
        }

        expect(daysToYears(365)).toBe(1)
        expect(call.price).toBeCloseTo(10.4506, 3)
        expect(call.price).toBeCloseTo(blackScholesPrice(model), 10)
        expect(call.delta).toBeCloseTo(0.6368, 4)
        expect(call.gamma).toBeCloseTo(0.018762, 5)
        expect(call.vega).toBeCloseTo(0.37524, 5)
        expect(call.thetaPerDay).toBeCloseTo(-0.017573, 5)
        expect(call.thetaPerYear).toBeCloseTo(call.thetaPerDay * 365, 8)
        expect(call.rho).toBeGreaterThan(0)

        const parity = 100 - 100 * Math.exp(-0.05)
        expect(call.price - put.price).toBeCloseTo(parity, 6)
        expect(call.delta - put.delta).toBeCloseTo(1, 6)
    })

    it("recovers volatility from a market price and rejects an impossible one", () => {
        const price = priceOption({ ...textbook, volatility: 0.35 }).price
        const solved = priceOption({ ...textbook, marketPrice: price })
        expect(solved.impliedVolatility).toBeCloseTo(0.35, 4)
        expect(solved.impliedVolatilityNote).toBeNull()

        const impossible = priceOption({ ...textbook, marketPrice: 0.0001 })
        expect(impossible.impliedVolatility).toBeNull()
        expect(impossible.impliedVolatilityNote).toMatch(/No implied volatility/)
    })
})
