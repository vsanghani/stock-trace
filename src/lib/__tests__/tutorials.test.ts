import { renderToStaticMarkup } from "react-dom/server"
import { compile } from "@mdx-js/mdx"
import { describe, expect, it } from "vitest"

import { generateMetadata, generateStaticParams } from "@/app/tutorials/[slug]/page"
import TutorialsPage from "@/app/tutorials/page"
import sitemap from "@/app/sitemap"
import { TutorialArticle } from "@/components/tutorials/tutorial-article"
import { Footer } from "@/components/footer"
import {
    getAllTutorials,
    getRelatedTutorials,
    getTutorialBySlug,
    getTutorialSlugs,
    getTutorialsByCategory,
    parseTutorialSource,
    shouldShowTableOfContents,
    TUTORIAL_CATEGORIES,
    TUTORIAL_DISCLAIMER,
    TutorialNotFoundError,
} from "@/lib/tutorials"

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

describe("tutorial loader", () => {
    it("loads every mdx file and the starter set", () => {
        const slugs = getTutorialSlugs()
        expect(slugs.length).toBeGreaterThanOrEqual(8)
        expect(slugs).toEqual(expect.arrayContaining([...STARTER_SLUGS]))
        expect(getAllTutorials().map((tutorial) => tutorial.slug).sort()).toEqual([...slugs].sort())
    })

    it("resolves a slug and rejects unknown or unsafe slugs", () => {
        const tutorial = getTutorialBySlug("what-is-a-stock")
        expect(tutorial.title).toBe("What is a stock")
        expect(tutorial.category).toBe("getting-started")
        expect(tutorial.updated).toBe("2026-12-05")
        expect(tutorial.readingTime).toBeGreaterThanOrEqual(3)

        expect(() => getTutorialBySlug("not-a-tutorial")).toThrow(TutorialNotFoundError)
        expect(() => getTutorialBySlug("../package")).toThrow(TutorialNotFoundError)
        expect(() => getTutorialBySlug("what-is-a-stock.mdx")).toThrow(TutorialNotFoundError)
    })

    it("groups articles into the four categories, in order", () => {
        const groups = getTutorialsByCategory()
        expect(groups.map((group) => group.category.id)).toEqual(
            TUTORIAL_CATEGORIES.map((category) => category.id)
        )
        expect(groups.map((group) => group.category.title)).toEqual([
            "Getting started",
            "Stocks",
            "Options",
            "Risk & pitfalls",
        ])
        for (const group of groups) {
            expect(group.tutorials.length).toBeGreaterThan(0)
            const orders = group.tutorials.map((tutorial) => tutorial.order)
            expect([...orders].sort((a, b) => a - b)).toEqual(orders)
        }
    })

    it("builds a table of contents from headings and embeds matching ids", () => {
        for (const tutorial of getAllTutorials()) {
            expect(tutorial.headings.length).toBeGreaterThanOrEqual(3)
            expect(shouldShowTableOfContents(tutorial.headings)).toBe(true)
            expect(new Set(tutorial.headings.map((heading) => heading.id)).size).toBe(
                tutorial.headings.length
            )
            for (const heading of tutorial.headings) {
                expect(tutorial.body).toContain(`id="${heading.id}"`)
                expect(heading.level === 2 || heading.level === 3).toBe(true)
            }
        }
    })

    it("resolves related tutorials and in-body tutorial links", () => {
        const greeks = getTutorialBySlug("options-greeks")
        const related = getRelatedTutorials(greeks)
        expect(related.map((tutorial) => tutorial.slug)).toEqual(greeks.relatedSlugs)
        expect(related.map((tutorial) => tutorial.slug)).toContain("implied-volatility")
        expect(greeks.content).toContain("](/tools/options-calculator)")

        for (const tutorial of getAllTutorials()) {
            expect(getRelatedTutorials(tutorial).every((item) => item.slug !== tutorial.slug)).toBe(true)
        }
    })

    it("keeps the copy free of broker picks and studio names", () => {
        const blob = getAllTutorials()
            .map((tutorial) => `${tutorial.title}\n${tutorial.summary}\n${tutorial.content}`)
            .join("\n")
        expect(blob).not.toMatch(/vertex/i)
        expect(blob).not.toMatch(/\bvrtx\b/i)
        expect(blob).not.toMatch(/studio/i)
        expect(blob).not.toMatch(BROKER_NAMES)
        expect(TUTORIAL_DISCLAIMER).toContain("not financial advice")
    })

    it("rejects incomplete frontmatter and a body h1", () => {
        const valid = `---
title: Short note
summary: A short note used only to check that a brief tutorial does not grow a table of contents.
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
        const parsed = parseTutorialSource("short-note", valid)
        expect(shouldShowTableOfContents(parsed.headings)).toBe(false)
        expect(parsed.readingTime).toBeGreaterThanOrEqual(1)

        expect(() => parseTutorialSource("bad note", valid)).toThrow(/Invalid tutorial slug/)
        expect(() =>
            parseTutorialSource("short-note", valid.replace('category: getting-started', "category: nope"))
        ).toThrow(/category/)
        expect(() => parseTutorialSource("short-note", valid.replace("## And two\n", "# And a title\n"))).toThrow(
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
        const parsed = parseTutorialSource("duplicate-headings", source)
        expect(parsed.headings.map((heading) => heading.id)).toEqual(["same-title", "same-title-2"])
    })
})

describe("tutorial routes", () => {
    it("static params match the loaded slugs", async () => {
        const params = await generateStaticParams()
        expect(params.map((item) => item.slug).sort()).toEqual(getTutorialSlugs().sort())
    })

    it("builds article metadata and a not-found fallback", async () => {
        const metadata = await generateMetadata({
            params: Promise.resolve({ slug: "what-are-options" }),
        })
        expect(metadata.title).toBe("What are options")
        expect(metadata.description).toBe(getTutorialBySlug("what-are-options").summary)
        expect(metadata.alternates).toMatchObject({ canonical: "/tutorials/what-are-options" })
        expect(metadata.openGraph).toMatchObject({
            type: "article",
            url: "/tutorials/what-are-options",
            title: "What are options",
        })

        const missing = await generateMetadata({
            params: Promise.resolve({ slug: "missing-tutorial" }),
        })
        expect(missing.title).toBe("Tutorial not found")
    })

    it("adds the index and each article to the sitemap", () => {
        const urls = sitemap().map((entry) => entry.url)
        expect(urls.some((url) => url.endsWith("/tutorials"))).toBe(true)
        for (const slug of getTutorialSlugs()) {
            expect(urls.some((url) => url.endsWith(`/tutorials/${slug}`))).toBe(true)
        }
    })

    it("renders the index with categories, links, and the disclaimer", () => {
        const html = renderToStaticMarkup(TutorialsPage())
        expect(html).toContain("Tutorials")
        expect(html).toContain(TUTORIAL_DISCLAIMER)
        expect(html).toContain("Getting started")
        expect(html).toContain("Risk &amp; pitfalls")
        for (const slug of STARTER_SLUGS) {
            expect(html).toContain(`href="/tutorials/${slug}"`)
        }
        expect(html).toContain('"@type":"CollectionPage"')
        expect(html).not.toMatch(/vertex/i)
    })

    it("renders article chrome with the disclaimer, date, contents, and related links", () => {
        const tutorial = getTutorialBySlug("options-greeks")
        const html = renderToStaticMarkup(
            TutorialArticle({
                tutorial,
                related: getRelatedTutorials(tutorial),
                children: "Body copy",
            })
        )
        expect(html).toContain("Body copy")
        expect(html).toContain(TUTORIAL_DISCLAIMER)
        expect(html).toContain('dateTime="2026-12-05"')
        expect(html).toContain("5 December 2026")
        expect(html).toContain("On this page")
        expect(html).toContain(`${tutorial.readingTime} min read`)
        for (const heading of tutorial.headings) {
            expect(html).toContain(`href="#${heading.id}"`)
        }
        for (const related of getRelatedTutorials(tutorial)) {
            expect(html).toContain(`href="/tutorials/${related.slug}"`)
        }
        expect(html).toContain('"@type":"Article"')
        expect(html).toContain("Plutox")
        expect(html).not.toMatch(/vertex/i)
    })

    it("links Tutorials from the footer", () => {
        const html = renderToStaticMarkup(Footer())
        expect(html).toContain('href="/tutorials"')
        expect(html).toContain("Tutorials")
        expect(html).toContain("Built by")
        expect(html).toContain("Vrtx Labs")
    })
})

describe("tutorial mdx", () => {
    it("compiles a prepared article body", async () => {
        const tutorial = getTutorialBySlug("what-is-a-stock")
        const compiled = await compile(tutorial.body)
        const source = String(compiled)
        expect(source).toContain(tutorial.headings[0].id)
        expect(source).toContain(tutorial.headings[0].text)
    })
})
