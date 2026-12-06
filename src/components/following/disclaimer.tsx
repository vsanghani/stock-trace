import { STRINGS } from "@/lib/following/copy"

export function FollowingDisclaimer() {
    return (
        <aside
            role="note"
            aria-label={STRINGS.disclaimerLabel}
            className="mt-12 rounded-xl border border-border bg-secondary/40 px-4 py-3 text-xs leading-relaxed text-muted-foreground"
        >
            <p>{STRINGS.disclaimer}</p>
            <p className="mt-2">{STRINGS.legalEntity}</p>
        </aside>
    )
}
