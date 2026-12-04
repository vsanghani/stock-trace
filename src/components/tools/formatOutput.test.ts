import { describe, expect, it } from "vitest"

import { HELP_COPY } from "./helpCopy"
import { formatOutput, placePopover, toggleHelp } from "./formatOutput"

describe("formatOutput", () => {
    it("shows two decimal places and keeps tiny non-zero values visible", () => {
        expect(formatOutput(10.4506)).toBe("10.45")
        expect(formatOutput(0.6368)).toBe("0.64")
        expect(formatOutput(644.0571)).toBe("644.06")
        expect(formatOutput(-6.414)).toBe("-6.41")
        expect(formatOutput(0)).toBe("0.00")
        expect(formatOutput(0.004)).toBe("<0.01")
        expect(formatOutput(-0.004)).toBe(">-0.01")
        expect(formatOutput(0.01)).toBe("0.01")
    })
})

describe("help popovers", () => {
    it("opens one explanation at a time and closes it on a second tap", () => {
        expect(toggleHelp(null, "delta")).toBe("delta")
        expect(toggleHelp("delta", "delta")).toBeNull()
        expect(toggleHelp("delta", "gamma")).toBe("gamma")
    })

    it("keeps the panel inside a 390px-wide screen", () => {
        const placed = placePopover(
            { top: 40, bottom: 68, left: 300 },
            { width: 390, height: 800 },
            { width: 288, height: 120 }
        )
        expect(placed.left).toBeGreaterThanOrEqual(8)
        expect(placed.left + placed.width).toBeLessThanOrEqual(382)
        expect(placed.top).toBeGreaterThanOrEqual(8)
    })

    it("flips above the icon when there is no room below", () => {
        const placed = placePopover(
            { top: 700, bottom: 728, left: 16 },
            { width: 390, height: 800 },
            { width: 288, height: 140 }
        )
        expect(placed.top).toBeLessThan(700)
    })

    it("explains delta with a worked example and the unit", () => {
        expect(HELP_COPY.delta).toContain("0.60")
        expect(HELP_COPY.delta).toContain("stock")
        expect(HELP_COPY.delta).toMatch(/per 1 of stock price/)
    })
})
