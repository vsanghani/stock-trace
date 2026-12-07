import { redirect } from "next/navigation"

import { crossUserSharingEnabled } from "@/lib/following/config"
import { STRINGS } from "@/lib/following/copy"
import { positionChangeSentence } from "@/lib/following/format"
import { visibleChanges } from "@/lib/following/publish"
import { requireNamedTester } from "@/lib/following/runtime"

export const dynamic = "force-dynamic"

export default async function AlertsPage() {
    const gate = await requireNamedTester()
    if (!gate.ok) {
        if ("redirectTo" in gate) redirect(gate.redirectTo)
        return <p className="text-sm">{gate.message}</p>
    }
    if (!crossUserSharingEnabled()) {
        return (
            <div className="space-y-6">
                <h1 className="text-3xl font-bold tracking-tight">{STRINGS.alertsTitle}</h1>
                <p className="text-sm">{STRINGS.sharingOff}</p>
            </div>
        )
    }
    const follows = await gate.store.listFollowing(gate.user.id)
    const leaders = await gate.store.getUsersByIds(follows.map((follow) => follow.leaderId))
    const names = new Map(leaders.map((leader) => [leader.id, leader.displayName]))
    const now = new Date()
    const changes = await gate.store.listPublishedChanges(
        follows.map((follow) => follow.leaderId),
        now
    )
    const lines = follows.flatMap((follow) =>
        visibleChanges(
            changes.filter((change) => change.leaderId === follow.leaderId),
            now,
            follow.createdAt
        ).map((change) => ({
            id: change.id,
            text: positionChangeSentence({
                name: names.get(follow.leaderId) ?? "",
                symbol: change.symbol,
                kind: change.kind,
                weightPct: change.weightPct,
                capturedAt: change.capturedAt,
            }),
        }))
    )

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold tracking-tight">{STRINGS.alertsTitle}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">{STRINGS.alertsIntro}</p>
            {lines.length === 0 ? (
                <p className="text-sm">{STRINGS.alertsEmpty}</p>
            ) : (
                <ul className="space-y-3">
                    {lines.map((line) => (
                        <li key={line.id} className="rounded-xl border border-border px-4 py-3 text-sm">
                            {line.text}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}
