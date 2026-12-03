import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import AboutPage, { metadata as aboutMetadata } from "@/app/about/page"
import CompanyPage, { metadata as companyMetadata } from "@/app/company/page"
import PrivacyPage from "@/app/privacy/page"
import TermsPage from "@/app/terms/page"
import { Footer } from "@/components/footer"

function descriptionOf(metadata: { description?: unknown }): string {
    return String(metadata.description ?? "")
}

function assertNoVrtxNarrative(html: string) {
    expect(html).not.toMatch(/vrtx|vertex|vrtxlabs|studio/i)
    expect(html).not.toMatch(/product of|operated by/i)
}

describe("Plutox brand wording", () => {
    it("keeps the footer credit as the only Built by Vrtx Labs line", () => {
        const html = renderToStaticMarkup(Footer())
        expect(html).toContain("Built by")
        expect(html).toContain("Vrtx Labs")
        expect(html).not.toContain("Vertex Labs")
        expect(html.toLowerCase()).not.toContain("studio")
        expect(html).toContain('href="https://www.vrtxlabs.tech"')
    })

    it("presents the company page as Plutox, without a studio or builder story", () => {
        const html = renderToStaticMarkup(CompanyPage())
        expect(html).toContain("Plutox is a separate company")
        expect(html).toContain("Plutox is its own business")
        assertNoVrtxNarrative(html)
        expect(descriptionOf(companyMetadata)).toBe(
            "Plutox is a company that provides a stock research workspace.",
        )
        expect(descriptionOf(companyMetadata)).not.toMatch(/studio|vrtx|vertex/i)
    })

    it("presents the about page as Plutox the company", () => {
        const html = renderToStaticMarkup(AboutPage())
        expect(html).toContain("Plutox is a separate company")
        expect(html).toContain("The company")
        assertNoVrtxNarrative(html)
        expect(descriptionOf(aboutMetadata)).toBe(
            "Plutox is a separate company and a research workspace for listed stocks.",
        )
        expect(descriptionOf(aboutMetadata)).not.toMatch(/studio|vrtx|vertex/i)
    })

    it("names Plutox as the privacy-policy company", () => {
        const html = renderToStaticMarkup(PrivacyPage())
        expect(html).toContain("Plutox is a separate company")
        expect(html).toContain("we mean Plutox")
        expect(html).toContain("handled by Plutox")
        assertNoVrtxNarrative(html)
    })

    it("names Plutox as the party in the terms", () => {
        const html = renderToStaticMarkup(TermsPage())
        expect(html).toContain("These terms govern access to Plutox.")
        expect(html).toContain("Plutox is not liable")
        expect(html).toContain("handled by Plutox")
        assertNoVrtxNarrative(html)
    })
})
