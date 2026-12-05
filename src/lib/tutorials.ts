import fs from "fs"
import path from "path"
import { cache } from "react"
import matter from "gray-matter"

/**
 * Tutorials live in `src/content/tutorials` as one MDX file per article.
 * The filename is the URL slug. Adding a file with the frontmatter checked
 * below is enough: the index, the article route, and the sitemap pick it up.
 */
const tutorialsDirectory = path.join(process.cwd(), "src/content/tutorials")

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const WORDS_PER_MINUTE = 225
const TOC_MIN_SECTIONS = 3

export const TUTORIAL_DISCLAIMER =
    "This is general education, not financial advice. It is not a recommendation to buy, sell, or hold any security, and it is not a plan tailored to you. Rules, taxes, and products differ by country. Options buyers can lose the full premium. Options sellers can lose more than the premium they receive."

export const TUTORIAL_CATEGORIES = [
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

export type TutorialCategoryId = (typeof TUTORIAL_CATEGORIES)[number]["id"]

export type TutorialCategory = (typeof TUTORIAL_CATEGORIES)[number]

export type TutorialHeading = {
    id: string
    text: string
    level: 2 | 3
}

export type Tutorial = {
    slug: string
    title: string
    summary: string
    updated: string
    category: TutorialCategoryId
    order: number
    relatedSlugs: string[]
    keywords: string[]
    /** Markdown body as written in the file. */
    content: string
    /** Same body with stable heading ids for the table of contents. */
    body: string
    headings: TutorialHeading[]
    readingTime: number
}

export class TutorialNotFoundError extends Error {
    constructor(slug: string) {
        super(`Tutorial "${slug}" was not found.`)
        this.name = "TutorialNotFoundError"
    }
}

const CATEGORY_IDS = new Set<string>(TUTORIAL_CATEGORIES.map((category) => category.id))

export function getTutorialCategory(id: TutorialCategoryId): TutorialCategory {
    const category = TUTORIAL_CATEGORIES.find((item) => item.id === id)
    if (!category) {
        throw new Error(`Unknown tutorial category "${id}".`)
    }
    return category
}

export function shouldShowTableOfContents(headings: TutorialHeading[]): boolean {
    return headings.filter((heading) => heading.level === 2).length >= TOC_MIN_SECTIONS
}

export function getTutorialSlugs(): string[] {
    if (!fs.existsSync(tutorialsDirectory)) return []
    return fs
        .readdirSync(tutorialsDirectory)
        .filter((file) => file.endsWith(".mdx"))
        .map((file) => file.slice(0, -".mdx".length))
        .sort()
}

function assertSlug(slug: string): void {
    if (!SLUG_PATTERN.test(slug)) {
        throw new Error(
            `Invalid tutorial slug "${slug}". Use lowercase words separated by hyphens.`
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
export function prepareTutorialBody(markdown: string, slug: string): {
    body: string
    headings: TutorialHeading[]
} {
    const lines = markdown.replace(/^\uFEFF/, "").split("\n")
    const headings: TutorialHeading[] = []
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
                `Tutorial "${slug}" has a top-level heading in the body. Use ## sections. The page renders the title.`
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
            throw new Error(`Tutorial "${slug}" has an empty heading.`)
        }
        const id = uniqueHeadingId(text, seen)
        headings.push({ id, text, level })
        output.push(
            `<h${level} id="${id}" className="scroll-mt-24">${escapeJsxText(text)}</h${level}>`
        )
    }

    if (inFence) {
        throw new Error(`Tutorial "${slug}" has an unclosed code fence.`)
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
        throw new Error(`Tutorial "${slug}" needs ${field} as a non-empty list.`)
    }
    const items: string[] = []
    for (const item of value) {
        const text = asCleanString(item)
        if (!text) {
            throw new Error(`Tutorial "${slug}" has an empty ${field} entry.`)
        }
        items.push(text)
    }
    return items
}

/**
 * Parse one tutorial file's source. Cross-file checks (related slugs that
 * exist, unique order) happen in `getAllTutorials`.
 */
export function parseTutorialSource(slug: string, source: string): Tutorial {
    assertSlug(slug)
    const { data, content } = matter(source)
    const record = data as Record<string, unknown>
    const allowed = new Set(["title", "summary", "updated", "category", "order", "related", "keywords"])
    for (const key of Object.keys(record)) {
        if (!allowed.has(key)) {
            throw new Error(`Tutorial "${slug}" has unknown frontmatter "${key}".`)
        }
    }

    const title = asCleanString(record.title)
    if (!title || title.length > 80) {
        throw new Error(`Tutorial "${slug}" needs a title of 1 to 80 characters.`)
    }

    const summary = asCleanString(record.summary)
    if (!summary || summary.length < 40 || summary.length > 180) {
        throw new Error(`Tutorial "${slug}" needs a summary of 40 to 180 characters.`)
    }

    const updated = asCleanString(record.updated)
    if (!updated || !DATE_PATTERN.test(updated) || Number.isNaN(Date.parse(`${updated}T12:00:00Z`))) {
        throw new Error(
            `Tutorial "${slug}" needs updated as a quoted YYYY-MM-DD date, for example "2026-12-05".`
        )
    }

    const category = asCleanString(record.category)
    if (!category || !CATEGORY_IDS.has(category)) {
        throw new Error(
            `Tutorial "${slug}" has category "${String(record.category)}". Use one of: ${[...CATEGORY_IDS].join(", ")}.`
        )
    }

    if (typeof record.order !== "number" || !Number.isInteger(record.order) || record.order < 1) {
        throw new Error(`Tutorial "${slug}" needs order as a positive integer.`)
    }

    const relatedSlugs = parseStringList(record.related, slug, "related")
    if (relatedSlugs.length > 3) {
        throw new Error(`Tutorial "${slug}" can list at most 3 related tutorials.`)
    }
    for (const related of relatedSlugs) {
        if (!SLUG_PATTERN.test(related)) {
            throw new Error(`Tutorial "${slug}" has an invalid related slug "${related}".`)
        }
        if (related === slug) {
            throw new Error(`Tutorial "${slug}" cannot list itself as related.`)
        }
    }
    if (new Set(relatedSlugs).size !== relatedSlugs.length) {
        throw new Error(`Tutorial "${slug}" repeats a related slug.`)
    }

    const keywords = record.keywords === undefined
        ? []
        : parseStringList(record.keywords, slug, "keywords")
    if (keywords.length > 8) {
        throw new Error(`Tutorial "${slug}" can list at most 8 keywords.`)
    }

    const prepared = prepareTutorialBody(content, slug)

    return {
        slug,
        title,
        summary,
        updated,
        category: category as TutorialCategoryId,
        order: record.order,
        relatedSlugs,
        keywords,
        content,
        body: prepared.body,
        headings: prepared.headings,
        readingTime: readingTimeOf(content),
    }
}

function loadTutorial(slug: string): Tutorial {
    if (!SLUG_PATTERN.test(slug)) {
        throw new TutorialNotFoundError(slug)
    }
    const fullPath = path.join(tutorialsDirectory, `${slug}.mdx`)
    if (!fs.existsSync(fullPath)) {
        throw new TutorialNotFoundError(slug)
    }
    return parseTutorialSource(slug, fs.readFileSync(fullPath, "utf8"))
}

export const getTutorialBySlug = cache(loadTutorial)

function validateLibrary(tutorials: Tutorial[]): void {
    const bySlug = new Map(tutorials.map((tutorial) => [tutorial.slug, tutorial]))
    const orders = new Map<string, Set<number>>()

    for (const tutorial of tutorials) {
        const used = orders.get(tutorial.category) ?? new Set<number>()
        if (used.has(tutorial.order)) {
            throw new Error(
                `Tutorial "${tutorial.slug}" reuses order ${tutorial.order} in category "${tutorial.category}".`
            )
        }
        used.add(tutorial.order)
        orders.set(tutorial.category, used)

        for (const related of tutorial.relatedSlugs) {
            if (!bySlug.has(related)) {
                throw new Error(
                    `Tutorial "${tutorial.slug}" links related slug "${related}", which has no file in src/content/tutorials.`
                )
            }
        }

        const linked = tutorial.content.matchAll(/\]\(\/tutorials\/([a-z0-9-]+)\)/g)
        for (const match of linked) {
            if (!bySlug.has(match[1])) {
                throw new Error(
                    `Tutorial "${tutorial.slug}" links /tutorials/${match[1]}, which has no file.`
                )
            }
        }
    }
}

export function getAllTutorials(): Tutorial[] {
    const tutorials = getTutorialSlugs().map((slug) => getTutorialBySlug(slug))
    validateLibrary(tutorials)
    const categoryOrder = new Map(TUTORIAL_CATEGORIES.map((category, index) => [category.id, index]))
    return tutorials.sort((a, b) => {
        const categoryDiff = (categoryOrder.get(a.category) ?? 0) - (categoryOrder.get(b.category) ?? 0)
        if (categoryDiff !== 0) return categoryDiff
        return a.order - b.order
    })
}

export type TutorialGroup = {
    category: TutorialCategory
    tutorials: Tutorial[]
}

export function getTutorialsByCategory(tutorials = getAllTutorials()): TutorialGroup[] {
    return TUTORIAL_CATEGORIES.map((category) => ({
        category,
        tutorials: tutorials.filter((tutorial) => tutorial.category === category.id),
    }))
}

export function getRelatedTutorials(tutorial: Tutorial, tutorials = getAllTutorials()): Tutorial[] {
    return tutorial.relatedSlugs.map((slug) => {
        const related = tutorials.find((item) => item.slug === slug)
        if (!related) {
            throw new Error(`Tutorial "${tutorial.slug}" is missing related tutorial "${slug}".`)
        }
        return related
    })
}
