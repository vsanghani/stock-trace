import fs from "fs"
import path from "path"
import { cache } from "react"
import matter from "gray-matter"

/**
 * Guides live in `src/content/playbook` as one MDX file each.
 * The filename is the URL slug. Adding a file with the frontmatter checked
 * below is enough: the index, the guide route, and the sitemap pick it up.
 */
const playbookDirectory = path.join(process.cwd(), "src/content/playbook")

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const WORDS_PER_MINUTE = 225
const TOC_MIN_SECTIONS = 3

export const PLAYBOOK_DISCLAIMER =
    "This is general education, not financial advice. It is not a recommendation to buy, sell, or hold any security, and it is not a plan tailored to you. Rules, taxes, and products differ by country. Options buyers can lose the full premium. Options sellers can lose more than the premium they receive."

export const PLAYBOOK_CATEGORIES = [
    {
        id: "getting-started",
        title: "Getting started",
        description:
            "What a stock is, how a first purchase actually works, and the two order types on almost every ticket.",
    },
    {
        id: "stocks",
        title: "Stocks",
        description:
            "How to read a quote, and how to keep one company from deciding the whole result.",
    },
    {
        id: "options",
        title: "Options",
        description:
            "Calls, puts, the Greeks, implied volatility, and a few basic strategies with the risks attached.",
    },
    {
        id: "risk",
        title: "Risk & pitfalls",
        description:
            "Hype, borrowed money, and pressure to act. Patterns worth recognizing before money moves.",
    },
] as const

export type PlaybookCategoryId = (typeof PLAYBOOK_CATEGORIES)[number]["id"]

export type PlaybookCategory = (typeof PLAYBOOK_CATEGORIES)[number]

export type GuideHeading = {
    id: string
    text: string
    level: 2 | 3
}

export type Guide = {
    slug: string
    title: string
    summary: string
    updated: string
    category: PlaybookCategoryId
    order: number
    relatedSlugs: string[]
    keywords: string[]
    /** Markdown body as written in the file. */
    content: string
    /** Same body with stable heading ids for the table of contents. */
    body: string
    headings: GuideHeading[]
    readingTime: number
}

export class GuideNotFoundError extends Error {
    constructor(slug: string) {
        super(`Guide "${slug}" was not found.`)
        this.name = "GuideNotFoundError"
    }
}

const CATEGORY_IDS = new Set<string>(PLAYBOOK_CATEGORIES.map((category) => category.id))

export function getPlaybookCategory(id: PlaybookCategoryId): PlaybookCategory {
    const category = PLAYBOOK_CATEGORIES.find((item) => item.id === id)
    if (!category) {
        throw new Error(`Unknown guide category "${id}".`)
    }
    return category
}

export function shouldShowTableOfContents(headings: GuideHeading[]): boolean {
    return headings.filter((heading) => heading.level === 2).length >= TOC_MIN_SECTIONS
}

export function getGuideSlugs(): string[] {
    if (!fs.existsSync(playbookDirectory)) return []
    return fs
        .readdirSync(playbookDirectory)
        .filter((file) => file.endsWith(".mdx"))
        .map((file) => file.slice(0, -".mdx".length))
        .sort()
}

function assertSlug(slug: string): void {
    if (!SLUG_PATTERN.test(slug)) {
        throw new Error(
            `Invalid guide slug "${slug}". Use lowercase words separated by hyphens.`
        )
    }
}

function asCleanString(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : undefined
}

function slugifyHeading(text: string): string {
    const base = text
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/&/g, " and ")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
    return base || "section"
}

function uniqueHeadingId(text: string, seen: Map<string, number>): string {
    const base = slugifyHeading(text)
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    return count === 0 ? base : `${base}-${count + 1}`
}

function escapeJsxText(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/{/g, "&#123;")
        .replace(/}/g, "&#125;")
}

/**
 * Turn ATX headings into JSX headings with ids. Fenced code is left alone.
 * The page title is rendered separately, so a body `#` heading is rejected.
 */
export function prepareGuideBody(markdown: string, slug: string): {
    body: string
    headings: GuideHeading[]
} {
    const lines = markdown.replace(/^\uFEFF/, "").split("\n")
    const headings: GuideHeading[] = []
    const seen = new Map<string, number>()
    const output: string[] = []
    let inFence = false

    for (const line of lines) {
        if (/^```/.test(line.trim())) {
            inFence = !inFence
            output.push(line)
            continue
        }

        if (!inFence && /^#\s+/.test(line)) {
            throw new Error(
                `Guide "${slug}" has a top-level heading in the body. Use ## sections. The page renders the title.`
            )
        }

        const match = !inFence ? /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line) : null
        if (!match) {
            output.push(line)
            continue
        }

        const level = match[1].length as 2 | 3
        const text = match[2].replace(/\s+/g, " ").trim()
        if (!text) {
            throw new Error(`Guide "${slug}" has an empty heading.`)
        }
        const id = uniqueHeadingId(text, seen)
        headings.push({ id, text, level })
        output.push(
            `<h${level} id="${id}" className="scroll-mt-24">${escapeJsxText(text)}</h${level}>`
        )
    }

    if (inFence) {
        throw new Error(`Guide "${slug}" has an unclosed code fence.`)
    }

    return { body: output.join("\n"), headings }
}

function readingTimeOf(markdown: string): number {
    const withoutFences = markdown.replace(/```[\s\S]*?```/g, " ")
    const words = withoutFences.trim().split(/\s+/).filter(Boolean)
    return Math.max(1, Math.ceil(words.length / WORDS_PER_MINUTE))
}

function parseStringList(value: unknown, slug: string, field: string): string[] {
    if (!Array.isArray(value) || value.length === 0) {
        throw new Error(`Guide "${slug}" needs ${field} as a non-empty list.`)
    }
    const items: string[] = []
    for (const item of value) {
        const text = asCleanString(item)
        if (!text) {
            throw new Error(`Guide "${slug}" has an empty ${field} entry.`)
        }
        items.push(text)
    }
    return items
}

/**
 * Parse one guide file's source. Cross-file checks (related slugs that
 * exist, unique order) happen in `getAllGuides`.
 */
export function parseGuideSource(slug: string, source: string): Guide {
    assertSlug(slug)
    const { data, content } = matter(source)
    const record = data as Record<string, unknown>
    const allowed = new Set(["title", "summary", "updated", "category", "order", "related", "keywords"])
    for (const key of Object.keys(record)) {
        if (!allowed.has(key)) {
            throw new Error(`Guide "${slug}" has unknown frontmatter "${key}".`)
        }
    }

    const title = asCleanString(record.title)
    if (!title || title.length > 80) {
        throw new Error(`Guide "${slug}" needs a title of 1 to 80 characters.`)
    }

    const summary = asCleanString(record.summary)
    if (!summary || summary.length < 40 || summary.length > 180) {
        throw new Error(`Guide "${slug}" needs a summary of 40 to 180 characters.`)
    }

    const updated = asCleanString(record.updated)
    if (!updated || !DATE_PATTERN.test(updated) || Number.isNaN(Date.parse(`${updated}T12:00:00Z`))) {
        throw new Error(
            `Guide "${slug}" needs updated as a quoted YYYY-MM-DD date, for example "2026-12-05".`
        )
    }

    const category = asCleanString(record.category)
    if (!category || !CATEGORY_IDS.has(category)) {
        throw new Error(
            `Guide "${slug}" has category "${String(record.category)}". Use one of: ${[...CATEGORY_IDS].join(", ")}.`
        )
    }

    if (typeof record.order !== "number" || !Number.isInteger(record.order) || record.order < 1) {
        throw new Error(`Guide "${slug}" needs order as a positive integer.`)
    }

    const relatedSlugs = parseStringList(record.related, slug, "related")
    if (relatedSlugs.length > 3) {
        throw new Error(`Guide "${slug}" can list at most 3 related guides.`)
    }
    for (const related of relatedSlugs) {
        if (!SLUG_PATTERN.test(related)) {
            throw new Error(`Guide "${slug}" has an invalid related slug "${related}".`)
        }
        if (related === slug) {
            throw new Error(`Guide "${slug}" cannot list itself as related.`)
        }
    }
    if (new Set(relatedSlugs).size !== relatedSlugs.length) {
        throw new Error(`Guide "${slug}" repeats a related slug.`)
    }

    const keywords = record.keywords === undefined
        ? []
        : parseStringList(record.keywords, slug, "keywords")
    if (keywords.length > 8) {
        throw new Error(`Guide "${slug}" can list at most 8 keywords.`)
    }

    const prepared = prepareGuideBody(content, slug)

    return {
        slug,
        title,
        summary,
        updated,
        category: category as PlaybookCategoryId,
        order: record.order,
        relatedSlugs,
        keywords,
        content,
        body: prepared.body,
        headings: prepared.headings,
        readingTime: readingTimeOf(content),
    }
}

function loadGuide(slug: string): Guide {
    if (!SLUG_PATTERN.test(slug)) {
        throw new GuideNotFoundError(slug)
    }
    const fullPath = path.join(playbookDirectory, `${slug}.mdx`)
    if (!fs.existsSync(fullPath)) {
        throw new GuideNotFoundError(slug)
    }
    return parseGuideSource(slug, fs.readFileSync(fullPath, "utf8"))
}

export const getGuideBySlug = cache(loadGuide)

function validateLibrary(guides: Guide[]): void {
    const bySlug = new Map(guides.map((guide) => [guide.slug, guide]))
    const orders = new Map<string, Set<number>>()

    for (const guide of guides) {
        const used = orders.get(guide.category) ?? new Set<number>()
        if (used.has(guide.order)) {
            throw new Error(
                `Guide "${guide.slug}" reuses order ${guide.order} in category "${guide.category}".`
            )
        }
        used.add(guide.order)
        orders.set(guide.category, used)

        for (const related of guide.relatedSlugs) {
            if (!bySlug.has(related)) {
                throw new Error(
                    `Guide "${guide.slug}" links related slug "${related}", which has no file in src/content/playbook.`
                )
            }
        }

        const linked = guide.content.matchAll(/\]\(\/playbook\/([a-z0-9-]+)\)/g)
        for (const match of linked) {
            if (!bySlug.has(match[1])) {
                throw new Error(
                    `Guide "${guide.slug}" links /playbook/${match[1]}, which has no file.`
                )
            }
        }
    }
}

export function getAllGuides(): Guide[] {
    const guides = getGuideSlugs().map((slug) => getGuideBySlug(slug))
    validateLibrary(guides)
    const categoryOrder = new Map(PLAYBOOK_CATEGORIES.map((category, index) => [category.id, index]))
    return guides.sort((a, b) => {
        const categoryDiff = (categoryOrder.get(a.category) ?? 0) - (categoryOrder.get(b.category) ?? 0)
        if (categoryDiff !== 0) return categoryDiff
        return a.order - b.order
    })
}

export type GuideGroup = {
    category: PlaybookCategory
    guides: Guide[]
}

export function getGuidesByCategory(guides = getAllGuides()): GuideGroup[] {
    return PLAYBOOK_CATEGORIES.map((category) => ({
        category,
        guides: guides.filter((guide) => guide.category === category.id),
    }))
}

export function getRelatedGuides(guide: Guide, guides = getAllGuides()): Guide[] {
    return guide.relatedSlugs.map((slug) => {
        const related = guides.find((item) => item.slug === slug)
        if (!related) {
            throw new Error(`Guide "${guide.slug}" is missing related guide "${slug}".`)
        }
        return related
    })
}
