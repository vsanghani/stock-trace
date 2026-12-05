import type { TutorialHeading } from "@/lib/tutorials"

function HeadingLinks({ headings }: { headings: TutorialHeading[] }) {
    return (
        <ol className="space-y-1.5">
            {headings.map((heading) => (
                <li key={heading.id} className={heading.level === 3 ? "ml-3" : undefined}>
                    <a
                        href={`#${heading.id}`}
                        className="block py-1.5 text-sm leading-5 text-muted-foreground hover:text-foreground transition-colors"
                    >
                        {heading.text}
                    </a>
                </li>
            ))}
        </ol>
    )
}

export function TableOfContents({ headings }: { headings: TutorialHeading[] }) {
    return (
        <>
            <nav aria-label="On this page" className="lg:hidden">
                <details className="rounded-xl border border-border bg-background/70 px-4 py-3">
                    <summary className="cursor-pointer text-sm font-semibold text-foreground">
                        On this page
                    </summary>
                    <div className="mt-3 border-t border-border pt-3">
                        <HeadingLinks headings={headings} />
                    </div>
                </details>
            </nav>
            <nav aria-label="On this page" className="hidden lg:block">
                <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-foreground">
                        On this page
                    </p>
                    <div className="mt-3">
                        <HeadingLinks headings={headings} />
                    </div>
                </div>
            </nav>
        </>
    )
}
