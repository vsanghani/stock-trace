import { PerspectiveLoader } from "@/components/lab/perspective-loader"
import { PERSPECTIVE_DISCLAIMER } from "@/lib/lab/perspective-view"
import { privatePageMetadata } from "@/lib/site"

export const metadata = privatePageMetadata(
    "Live market board",
    "Unlisted watchlist board. Prices may be delayed and are not advice."
)

export default function PerspectiveLabPage() {
    return (
        <div className="container mx-auto max-w-7xl px-4 py-8">
            <header className="mb-8 space-y-3">
                <p className="inline-flex items-center rounded-full bg-amber-500/10 px-4 py-1.5 text-sm font-medium text-amber-600 dark:text-amber-400">
                    Unlisted prototype
                </p>
                <h1 className="text-4xl font-extrabold tracking-tighter">Live market board</h1>
                <p className="max-w-2xl text-muted-foreground">
                    A Perspective view of a watchlist. Prices come from the same Yahoo quotes as the rest of Plutox.
                </p>
                <p className="text-sm font-medium">{PERSPECTIVE_DISCLAIMER}</p>
            </header>
            <PerspectiveLoader />
        </div>
    )
}
