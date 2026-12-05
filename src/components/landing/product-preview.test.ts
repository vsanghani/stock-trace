import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { AAPL_SAMPLE_NOTE } from "@/components/landing/aapl-snapshot"
import { ProductPreview } from "@/components/landing/product-preview"
import { APP_LINKS, publicNavLinks } from "@/components/navbar"

describe("AAPL landing preview", () => {
    it("shows the 1 December 2026 close, not a placeholder", () => {
        const html = renderToStaticMarkup(ProductPreview())

        expect(html).toContain("AAPL")
        expect(html).toContain("Apple Inc.")
        expect(html).toContain("$351.19")
        expect(html).toContain("$2.81")
        expect(html).toContain("0.79%")
        expect(html).toContain("5.10T")
        expect(html).toContain("$360.83")
        expect(html).toContain("$243.42")
        expect(html).toContain("39.42")
        expect(html).toContain(AAPL_SAMPLE_NOTE)
        expect(html).toContain("1 December 2026, 4:00 p.m. America/New_York")
        expect(html).not.toContain("DEMO")
        expect(html).not.toContain("Placeholder")
    })
})

describe("public navbar", () => {
    it("uses the landing links on every signed-out page", () => {
        const home = publicNavLinks("/").map((link) => link.label)
        const about = publicNavLinks("/about")
        const blog = publicNavLinks("/blog")
        const privacy = publicNavLinks("/privacy")
        const tutorials = publicNavLinks("/tutorials/what-is-a-stock")

        expect(home).toEqual(["Features", "How it works", "Preview", "FAQ", "Calculator", "About", "Blog", "Tutorials"])
        for (const links of [about, blog, privacy, tutorials]) {
            expect(links.map((link) => link.label)).toEqual(home)
            expect(links.map((link) => link.href)).toEqual([
                "/#features",
                "/#how-it-works",
                "/#preview",
                "/#faq",
                "/tools/options-calculator",
                "/about",
                "/blog",
                "/tutorials",
            ])
        }
        expect(publicNavLinks("/").map((link) => link.href)).toEqual([
            "#features",
            "#how-it-works",
            "#preview",
            "#faq",
            "/tools/options-calculator",
            "/about",
            "/blog",
            "/tutorials",
        ])
        expect(APP_LINKS.map((link) => link.href)).toContain("/tutorials")
        expect(APP_LINKS.find((link) => link.href === "/tutorials")?.label).toBe("Tutorials")
    })
})
