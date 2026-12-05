import Link from "next/link"
import type { ReactNode } from "react"
import { format } from "date-fns"
import { ArrowLeft, Clock } from "lucide-react"
import { TableOfContents } from "@/components/tutorials/table-of-contents"
import {
    getTutorialCategory,
    shouldShowTableOfContents,
    TUTORIAL_DISCLAIMER,
    type Tutorial,
} from "@/lib/tutorials"
import { SITE_NAME, siteUrl } from "@/lib/site"

function formatUpdated(iso: string): string {
    return format(new Date(`${iso}T12:00:00`), "d MMMM yyyy")
}

export function TutorialArticle({
    tutorial,
    related,
    children,
}: {
    tutorial: Tutorial
    related: Tutorial[]
    children: ReactNode
}) {
    const category = getTutorialCategory(tutorial.category)
    const showToc = shouldShowTableOfContents(tutorial.headings)
    const articleUrl = new URL(`/tutorials/${tutorial.slug}`, siteUrl()).toString()
    const tutorialsUrl = new URL("/tutorials", siteUrl()).toString()
    const categoryUrl = new URL(`/tutorials#${category.id}`, siteUrl()).toString()
    const modified = `${tutorial.updated}T12:00:00.000Z`
    const structuredData = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Article",
                headline: tutorial.title,
                description: tutorial.summary,
                datePublished: modified,
                dateModified: modified,
                author: {
                    "@type": "Organization",
                    name: SITE_NAME,
                },
                publisher: {
                    "@type": "Organization",
                    name: SITE_NAME,
                },
                mainEntityOfPage: articleUrl,
                articleSection: category.title,
                keywords: tutorial.keywords.join(", "),
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    {
                        "@type": "ListItem",
                        position: 1,
                        name: "Tutorials",
                        item: tutorialsUrl,
                    },
                    {
                        "@type": "ListItem",
                        position: 2,
                        name: category.title,
                        item: categoryUrl,
                    },
                    {
                        "@type": "ListItem",
                        position: 3,
                        name: tutorial.title,
                        item: articleUrl,
                    },
                ],
            },
        ],
    }

    return (
        <article className="container mx-auto px-4 py-12 sm:px-6 md:py-20">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
                }}
            />
            <div className="mx-auto w-full max-w-6xl">
                <header className="max-w-3xl">
                    <Link
                        href="/tutorials"
                        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        All tutorials
                    </Link>
                    <p className="mt-6">
                        <a
                            href={`/tutorials#${category.id}`}
                            className="text-sm font-semibold uppercase tracking-[0.18em] text-amber-700 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300"
                        >
                            {category.title}
                        </a>
                    </p>
                    <h1 className="mt-3 text-4xl font-bold tracking-tight text-foreground md:text-5xl">
                        {tutorial.title}
                    </h1>
                    <p className="mt-5 text-lg leading-8 text-muted-foreground">
                        {tutorial.summary}
                    </p>
                    <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {tutorial.readingTime} min read
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                            Updated <time dateTime={tutorial.updated}>{formatUpdated(tutorial.updated)}</time>
                        </span>
                    </p>
                    <p
                        role="note"
                        className="mt-6 rounded-xl border border-amber-700/30 bg-amber-500/10 px-4 py-3 text-sm leading-6 text-foreground"
                    >
                        {TUTORIAL_DISCLAIMER}
                    </p>
                </header>

                <div
                    className={
                        showToc
                            ? "mt-10 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-12"
                            : "mt-10"
                    }
                >
                    {showToc ? <TableOfContents headings={tutorial.headings} /> : null}
                    <div className="min-w-0 max-w-3xl">
                        <div className="prose max-w-none md:prose-lg dark:prose-invert prose-headings:font-semibold prose-headings:tracking-tight prose-p:leading-8 prose-li:leading-7 prose-a:text-amber-700 dark:prose-a:text-amber-400">
                            {children}
                        </div>

                        {related.length > 0 ? (
                            <aside className="mt-14 border-t border-border pt-8" aria-labelledby="related-tutorials">
                                <h2 id="related-tutorials" className="text-2xl font-bold tracking-tight">
                                    Related tutorials
                                </h2>
                                <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                                    {related.map((item) => (
                                        <li key={item.slug}>
                                            <Link
                                                href={`/tutorials/${item.slug}`}
                                                className="block h-full rounded-xl border border-border bg-background/70 p-4 transition-colors hover:border-amber-600/50"
                                            >
                                                <span className="text-xs uppercase tracking-wider text-muted-foreground">
                                                    {item.readingTime} min read
                                                </span>
                                                <h3 className="mt-2 font-semibold leading-snug">{item.title}</h3>
                                                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                                                    {item.summary}
                                                </p>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </aside>
                        ) : null}

                        <p className="mt-10 text-sm leading-6 text-muted-foreground">
                            General education only. Not a recommendation to buy, sell, or hold any security.
                        </p>
                    </div>
                </div>
            </div>
        </article>
    )
}
