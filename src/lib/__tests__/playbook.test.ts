import { renderToStaticMarkup } from "react-dom/server"
import { compile } from "@mdx-js/mdx"
import { describe, expect, it } from "vitest"

import { generateMetadata, generateStaticParams } from "@/app/playbook/[slug]/page"
import PlaybookPage from "@/app/playbook/page"
import sitemap from "@/app/sitemap"
import { GuideArticle } from "@/components/playbook/guide-article"
import { Footer } from "@/components/footer"
import { PLAYBOOK_REDIRECTS, playbookRedirectPath } from "@/lib/playbook-redirects"
import {
    getAllGuides,
    getRelatedGuides,
    getGuideBySlug,
    getGuideSlugs,
    getGuidesByCategory,
    parseGuideSource,
    shouldShowTableOfContents,
    PLAYBOOK_CATEGORIES,
    PLAYBOOK_DISCLAIMER,
    GuideNotFoundError,
} from "@/lib/playbook"

const STARTER_SLUGS = [
    "what-is-a-stock",
    "how-to-buy-your-first-stock",
    "market-vs-limit-orders",
    "reading-a-stock-quote",
    "diversification-and-position-sizing",
    "beginner-mistakes-and-red-flags",
    "what-are-options",
    "options-greeks",
    "implied-volatility",
    "basic-options-strategies",
] as const

const BROKER_NAMES = /robinhood|fidelity|schwab|e\*trade|etrade|interactive brokers|td ameritrade|webull/i

describe("guide loader", () => {
    it("loads every mdx file and the starter set", () => {
        const slugs = getGuideSlugs()
        expect(slugs.length).toBeGreaterThanOrEqual(8)
        expect(slugs).toEqual(expect.arrayContaining([...STARTER_SLUGS]))
        expect(getAllGuides().map((guide) => guide.slug).sort()).toEqual([...slugs].sort())
    })

    it("resolves a slug and rejects unknown or unsafe slugs", () => {
        const guide = getGuideBySlug("what-is-a-stock")
        expect(guide.title).toBe("What is a stock")
        expect(guide.category).toBe("getting-started")
        expect(guide.updated).toBe("2026-12-05")
        expect(guide.readingTime).toBeGreaterThanOrEqual(3)

        expect(() => getGuideBySlug("not-a-guide")).toThrow(GuideNotFoundError)
        expect(() => getGuideBySlug("../package")).toThrow(GuideNotFoundError)
        expect(() => getGuideBySlug("what-is-a-stock.mdx")).toThrow(GuideNotFoundError)
    })

    it("groups articles into the four categories, in order", () => {
        const groups = getGuidesByCategory()
        expect(groups.map((group) => group.category.id)).toEqual(
            PLAYBOOK_CATEGORIES.map((category) => category.id)
        )
        expect(groups.map((group) => group.category.title)).toEqual([
            "Getting started",
            "Stocks",
            "Options",
            "Risk & pitfalls",
        ])
        for (const group of groups) {
            expect(group.guides.length).toBeGreaterThan(0)
            const orders = group.guides.map((guide) => guide.order)
            expect([...orders].sort((a, b) => a - b)).toEqual(orders)
        }
    })

    it("builds a table of contents from headings and embeds matching ids", () => {
        for (const guide of getAllGuides()) {
            expect(guide.headings.length).toBeGreaterThanOrEqual(3)
            expect(shouldShowTableOfContents(guide.headings)).toBe(true)
            expect(new Set(guide.headings.map((heading) => heading.id)).size).toBe(
                guide.headings.length
            )
            for (const heading of guide.headings) {
                expect(guide.body).toContain(`id="${heading.id}"`)
                expect(heading.level === 2 || heading.level === 3).toBe(true)
            }
        }
    })

    it("resolves related guides and in-body guide links", () => {
        const greeks = getGuideBySlug("options-greeks")
        const related = getRelatedGuides(greeks)
        expect(related.map((guide) => guide.slug)).toEqual(greeks.relatedSlugs)
        expect(related.map((guide) => guide.slug)).toContain("implied-volatility")
        expect(greeks.content).toContain("](/tools/options-calculator)")

        for (const guide of getAllGuides()) {
            expect(getRelatedGuides(guide).every((item) => item.slug !== guide.slug)).toBe(true)
        }
    })

    it("keeps the copy free of broker picks and studio names", () => {
        const blob = getAllGuides()
            .map((guide) => `${guide.title}\n${guide.summary}\n${guide.content}`)
            .join("\n")
        expect(blob).not.toMatch(/vertex/i)
        expect(blob).not.toMatch(/\bvrtx\b/i)
        expect(blob).not.toMatch(/studio/i)
        expect(blob).not.toMatch(BROKER_NAMES)
        expect(blob).not.toMatch(/\b(tutorials?|lessons?|courses?)\b/i)
        expect(PLAYBOOK_DISCLAIMER).toContain("not financial advice")
    })

    it("rejects incomplete frontmatter and a body h1", () => {
        const valid = `---
title: Short note
summary: A short note used only to check that a brief guide does not grow a table of contents.
updated: "2026-12-05"
category: getting-started
order: 9
related:
  - what-is-a-stock
---

A single idea.

## Only one

## And two
`
        const parsed = parseGuideSource("short-note", valid)
        expect(shouldShowTableOfContents(parsed.headings)).toBe(false)
        expect(parsed.readingTime).toBeGreaterThanOrEqual(1)

        expect(() => parseGuideSource("bad note", valid)).toThrow(/Invalid guide slug/)
        expect(() =>
            parseGuideSource("short-note", valid.replace('category: getting-started', "category: nope"))
        ).toThrow(/category/)
        expect(() => parseGuideSource("short-note", valid.replace("## And two\n", "# And a title\n"))).toThrow(
            /top-level heading/
        )
    })

    it("gives duplicate headings distinct ids", () => {
        const source = `---
title: Duplicate headings
summary: A fixture that repeats a heading so the table of contents cannot point at one shared id.
updated: "2026-12-05"
category: stocks
order: 4
related:
  - reading-a-stock-quote
---

## Same title

## Same title
`
        const parsed = parseGuideSource("duplicate-headings", source)
        expect(parsed.headings.map((heading) => heading.id)).toEqual(["same-title", "same-title-2"])
    })
})

describe("guide routes", () => {
    it("static params match the loaded slugs", async () => {
        const params = await generateStaticParams()
        expect(params.map((item) => item.slug).sort()).toEqual(getGuideSlugs().sort())
    })

    it("builds article metadata and a not-found fallback", async () => {
        const metadata = await generateMetadata({
            params: Promise.resolve({ slug: "what-are-options" }),
        })
        expect(metadata.title).toBe("What are options")
        expect(metadata.description).toBe(getGuideBySlug("what-are-options").summary)
        expect(metadata.alternates).toMatchObject({ canonical: "/playbook/what-are-options" })
        expect(metadata.openGraph).toMatchObject({
            type: "article",
            url: "/playbook/what-are-options",
            title: "What are options",
        })

        const missing = await generateMetadata({
            params: Promise.resolve({ slug: "missing-guide" }),
        })
        expect(missing.title).toBe("Guide not found")
    })

    it("adds the index and each article to the sitemap", () => {
        const urls = sitemap().map((entry) => entry.url)
        expect(urls.some((url) => /\/tutorials(?:\/|$)/.test(url))).toBe(false)
        expect(urls.some((url) => url.endsWith("/playbook"))).toBe(true)
        for (const slug of getGuideSlugs()) {
            expect(urls.some((url) => url.endsWith(`/playbook/${slug}`))).toBe(true)
        }
    })

    it("renders the index with categories, links, and the disclaimer", () => {
        const html = renderToStaticMarkup(PlaybookPage())
        expect(html).toContain("Playbook")
        expect(html).toContain(PLAYBOOK_DISCLAIMER)
        expect(html).toContain("Getting started")
        expect(html).toContain("Risk &amp; pitfalls")
        for (const slug of STARTER_SLUGS) {
            expect(html).toContain(`href="/playbook/${slug}"`)
        }
        expect(html).toContain('"@type":"CollectionPage"')
        expect(html).toContain("Plain-English guides to stocks, options and risk.")
        expect(html).not.toMatch(/vertex/i)
        expect(html).not.toMatch(/\b(tutorials?|lessons?|courses?)\b/i)
    })

    it("renders article chrome with the disclaimer, date, contents, and related links", () => {
        const guide = getGuideBySlug("options-greeks")
        const html = renderToStaticMarkup(
            GuideArticle({
                guide,
                related: getRelatedGuides(guide),
                children: "Body copy",
            })
        )
        expect(html).toContain("Body copy")
        expect(html).toContain(PLAYBOOK_DISCLAIMER)
        expect(html).toContain('dateTime="2026-12-05"')
        expect(html).toContain("5 December 2026")
        expect(html).toContain("On this page")
        expect(html).toContain(`${guide.readingTime} min read`)
        for (const heading of guide.headings) {
            expect(html).toContain(`href="#${heading.id}"`)
        }
        for (const related of getRelatedGuides(guide)) {
            expect(html).toContain(`href="/playbook/${related.slug}"`)
        }
        expect(html).toContain('"@type":"Article"')
        expect(html).toContain("Plutox")
        expect(html).toContain("Related guides")
        expect(html).not.toMatch(/vertex/i)
        expect(html).not.toMatch(/\b(tutorials?|lessons?|courses?)\b/i)
    })

    it("links Playbook from the footer", () => {
        const html = renderToStaticMarkup(Footer())
        expect(html).toContain('href="/playbook"')
        expect(html).toContain("Playbook")
        expect(html).toContain("Built by")
        expect(html).toContain("Vrtx Labs")
    })
})

describe("playbook redirects", () => {
    it("sends the old section paths to /playbook", () => {
        expect(playbookRedirectPath("/tutorials")).toBe("/playbook")
        expect(playbookRedirectPath("/tutorials/")).toBe("/playbook")
        expect(playbookRedirectPath("/tutorials/options-greeks")).toBe("/playbook/options-greeks")
        expect(playbookRedirectPath("/playbook")).toBeNull()
        expect(playbookRedirectPath("/playbook/options-greeks")).toBeNull()
        expect(PLAYBOOK_REDIRECTS).toEqual([
            { source: "/tutorials", destination: "/playbook", permanent: true },
            { source: "/tutorials/:slug", destination: "/playbook/:slug", permanent: true },
        ])
    })
})

describe("guide mdx", () => {
    it("compiles a prepared article body", async () => {
        const guide = getGuideBySlug("what-is-a-stock")
        const compiled = await compile(guide.body)
        const source = String(compiled)
        expect(source).toContain(guide.headings[0].id)
        expect(source).toContain(guide.headings[0].text)
    })
})
