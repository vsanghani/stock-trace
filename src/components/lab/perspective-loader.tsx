"use client"

import dynamic from "next/dynamic"

const PerspectiveBoard = dynamic(
    () => import("@/components/lab/perspective-board").then((mod) => mod.PerspectiveBoard),
    {
        ssr: false,
        loading: () => <p className="text-sm text-muted-foreground">Loading the market board…</p>,
    }
)

/** Client boundary so Next can skip SSR for the viewer. The page stays a server component. */
export function PerspectiveLoader() {
    return <PerspectiveBoard />
}
