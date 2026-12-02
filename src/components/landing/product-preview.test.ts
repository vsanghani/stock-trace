import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { AAPL_SAMPLE_NOTE } from "@/components/landing/aapl-snapshot"
import { ProductPreview } from "@/components/landing/product-preview"
import { publicNavLinks } from "@/components/navbar"
import AboutPage from "@/app/about/page"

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

        expect(home).toEqual(["Features", "How it works", "Preview", "FAQ", "About", "Blog"])
        for (const links of [about, blog, privacy]) {
            expect(links.map((link) => link.label)).toEqual(home)
            expect(links.map((link) => link.href)).toEqual([
                "/#features",
                "/#how-it-works",
                "/#preview",
                "/#faq",
                "/about",
                "/blog",
            ])
        }
        expect(publicNavLinks("/").map((link) => link.href)).toEqual([
            "#features",
            "#how-it-works",
            "#preview",
            "#faq",
            "/about",
            "/blog",
        ])
    })
})

describe("about page", () => {
    it("names Vrtx Labs and not Vertex Labs", () => {
        const html = renderToStaticMarkup(AboutPage())
        expect(html).toContain("Vrtx Labs")
        expect(html).not.toContain("Vertex Labs")
        expect(html).toContain('href="https://www.vrtxlabs.tech"')
        expect(html).toContain('target="_blank"')
        expect(html).toContain('rel="noopener noreferrer"')
    })
})
