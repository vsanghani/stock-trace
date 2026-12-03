/**
 * Inputs and results for the public options calculator.
 * Pricing stays in `blackScholes.ts`; this module only validates and labels.
 */

import {
    blackScholesPrice,
    greeks,
    impliedVolatility,
    thetaPerYear,
} from "./blackScholes"
import type { OptionType } from "./types"

export interface OptionCalculatorInputs {
    type: OptionType
    spot: number
    strike: number
    /** Calendar days until expiry. Zero is an expired contract. */
    daysToExpiry: number
    /** Decimal, so 0.05 is 5%. */
    riskFreeRate: number
    /** Decimal continuous dividend yield. */
    dividendYield: number
    /** Decimal annualised volatility. */
    volatility: number
    /** Optional market price used only for the implied-volatility solve. */
    marketPrice?: number | null
}

export interface OptionCalculatorResult {
    price: number
    delta: number
    gamma: number
    thetaPerDay: number
    thetaPerYear: number
    vega: number
    rho: number
    impliedVolatility: number | null
    /** Set when a market price was given and no volatility reproduces it. */
    impliedVolatilityNote: string | null
}

const NO_IV =
    "No implied volatility matches that price. It is outside the range the model can reproduce."

export function daysToYears(days: number): number {
    return days / 365
}

export function priceOption(inputs: OptionCalculatorInputs): OptionCalculatorResult {
    const timeToExpiry = daysToYears(inputs.daysToExpiry)
    const priced = {
        type: inputs.type,
        spot: inputs.spot,
        strike: inputs.strike,
        timeToExpiry,
        volatility: inputs.volatility,
        riskFreeRate: inputs.riskFreeRate,
        dividendYield: inputs.dividendYield,
    }
    const greek = greeks(priced)
    const marketPrice = inputs.marketPrice
    const solve = marketPrice != null && Number.isFinite(marketPrice)
    const iv = solve ? impliedVolatility(marketPrice, priced) : null

    return {
        price: blackScholesPrice(priced),
        delta: greek.delta,
        gamma: greek.gamma,
        thetaPerDay: greek.theta,
        thetaPerYear: thetaPerYear(priced),
        vega: greek.vega,
        rho: greek.rho,
        impliedVolatility: iv,
        impliedVolatilityNote: solve && iv == null ? NO_IV : null,
    }
}
