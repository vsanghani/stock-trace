import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { Footer } from "@/components/footer"
import { COMPANY_NAME, COMPANY_URL, SITE_NAME } from "@/lib/site"

describe("site branding", () => {
    it("uses Plutox as the product name and Vertex Labs as the studio", () => {
        expect(SITE_NAME).toBe("Plutox")
        expect(COMPANY_NAME).toBe("Vertex Labs")
        expect(COMPANY_URL).toBe("https://www.vrtxlabs.tech")
    })

    it("credits Vertex Labs in the footer with a new-tab link", () => {
        const html = renderToStaticMarkup(Footer())

        expect(html).toContain("Built by")
        expect(html).toContain("Vertex Labs")
        expect(html).toContain('href="https://www.vrtxlabs.tech"')
        expect(html).toContain('target="_blank"')
        expect(html).toContain('rel="noopener noreferrer"')
        expect(html).toContain("Plutox")
    })
})
