import Link from "next/link"
import { format } from "date-fns"
import { ArrowRight, Clock } from "lucide-react"
import {
    PLAYBOOK_DISCLAIMER,
    type GuideGroup,
} from "@/lib/playbook"

function formatUpdated(iso: string): string {
    return format(new Date(`${iso}T12:00:00`), "d MMMM yyyy")
}

export function GuideIndex({ groups }: { groups: GuideGroup[] }) {
    const total = groups.reduce((sum, group) => sum + group.guides.length, 0)

    return (
        <div className="container mx-auto px-4 py-12 sm:px-6 md:py-20">
            <header className="max-w-3xl">
                <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-amber-700 dark:text-amber-400">
                    Learn
                </p>
                <h1 className="text-4xl font-bold tracking-tight text-foreground md:text-5xl">
                    Playbook
                </h1>
                <p className="mt-5 text-lg leading-8 text-muted-foreground">
                    Plain-English guides to stocks, options and risk. {total} {total === 1 ? "guide" : "guides"}, grouped so you can start where you are.
                </p>
                <p
                    role="note"
                    className="mt-6 rounded-xl border border-amber-700/30 bg-amber-500/10 px-4 py-3 text-sm leading-6 text-foreground"
                >
                    {PLAYBOOK_DISCLAIMER}
                </p>
            </header>

            <nav aria-label="Playbook categories" className="mt-8 max-w-3xl">
                <ul className="flex flex-wrap gap-2">
                    {groups.map((group) => (
                        <li key={group.category.id}>
                            <a
                                href={`#${group.category.id}`}
                                className="inline-flex items-center gap-2 rounded-full border border-border bg-background/70 px-3 py-2 text-sm font-medium text-foreground hover:border-foreground/30 transition-colors"
                            >
                                {group.category.title}
                                <span className="text-xs text-muted-foreground">{group.guides.length}</span>
                            </a>
                        </li>
                    ))}
                </ul>
            </nav>

            <div className="mt-14 space-y-16">
                {groups.map((group) => (
                    <section
                        key={group.category.id}
                        id={group.category.id}
                        aria-labelledby={`${group.category.id}-title`}
                        className="scroll-mt-24"
                    >
                        <div className="max-w-3xl">
                            <h2
                                id={`${group.category.id}-title`}
                                className="text-2xl font-bold tracking-tight md:text-3xl"
                            >
                                {group.category.title}
                            </h2>
                            <p className="mt-2 text-base leading-7 text-muted-foreground">
                                {group.category.description}
                            </p>
                        </div>

                        {group.guides.length === 0 ? (
                            <p className="mt-6 text-sm text-muted-foreground">
                                No guides in this category yet.
                            </p>
                        ) : (
                            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                                {group.guides.map((guide) => (
                                    <li key={guide.slug}>
                                        <Link
                                            href={`/playbook/${guide.slug}`}
                                            className="group flex h-full flex-col rounded-xl border border-border bg-background/70 p-5 transition-colors hover:border-amber-600/50"
                                        >
                                            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                                    {guide.readingTime} min read
                                                </span>
                                                <time dateTime={guide.updated}>
                                                    Updated {formatUpdated(guide.updated)}
                                                </time>
                                            </p>
                                            <h3 className="mt-3 text-xl font-semibold tracking-tight text-foreground group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                                                {guide.title}
                                            </h3>
                                            <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
                                                {guide.summary}
                                            </p>
                                            <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold">
                                                Read guide
                                                <ArrowRight
                                                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                                                    aria-hidden="true"
                                                />
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                ))}
            </div>
        </div>
    )
}
