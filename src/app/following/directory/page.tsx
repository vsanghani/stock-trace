import Link from "next/link"
import { redirect } from "next/navigation"

import { publicDisplayName } from "@/lib/following/auth"
import { consentIsCurrent } from "@/lib/following/consent"
import { crossUserSharingEnabled } from "@/lib/following/config"
import { CONSENT_VERSIONS, STRINGS } from "@/lib/following/copy"
import { formatJoined } from "@/lib/following/format"
import { directoryOrder } from "@/lib/following/publish"
import { requireNamedTester } from "@/lib/following/runtime"

export const dynamic = "force-dynamic"

export default async function DirectoryPage() {
    const gate = await requireNamedTester()
    if (!gate.ok) {
        if ("redirectTo" in gate) redirect(gate.redirectTo)
        return <p className="text-sm">{gate.message}</p>
    }
    if (!crossUserSharingEnabled()) {
        return (
            <div className="space-y-6">
                <h1 className="text-3xl font-bold tracking-tight">{STRINGS.directoryTitle}</h1>
                <p className="text-sm">{STRINGS.sharingOff}</p>
            </div>
        )
    }
    const consented = await gate.store.listLeaderConsented(CONSENT_VERSIONS.leader)
    const visible = []
    for (const leader of consented) {
        const row = await gate.store.getConsent(leader.id, "leader", CONSENT_VERSIONS.leader)
        if (consentIsCurrent(row, "leader") && publicDisplayName(leader.displayName)) visible.push(leader)
    }
    const leaders = directoryOrder(visible)

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold tracking-tight">{STRINGS.directoryTitle}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">{STRINGS.directoryIntro}</p>
            {leaders.length === 0 ? (
                <p className="text-sm">{STRINGS.directoryEmpty}</p>
            ) : (
                <ul className="divide-y divide-border rounded-xl border border-border">
                    {leaders.map((leader) => (
                        <li key={leader.id}>
                            <Link href={`/following/leaders/${leader.slug}`} className="flex items-baseline justify-between gap-4 px-4 py-3 hover:bg-secondary/40">
                                <span className="font-medium">{leader.displayName}</span>
                                <span className="text-sm text-muted-foreground">{formatJoined(leader.createdAt)}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}
