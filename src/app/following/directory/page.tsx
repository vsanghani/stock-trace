import Link from "next/link"
import { redirect } from "next/navigation"

import { consentVersion } from "@/lib/following/config"
import { STRINGS } from "@/lib/following/copy"
import { formatJoined } from "@/lib/following/format"
import { directoryOrder } from "@/lib/following/publish"
import { requireTester } from "@/lib/following/runtime"

export const dynamic = "force-dynamic"

export default async function DirectoryPage() {
    const gate = await requireTester()
    if (!gate.ok) {
        if ("redirectTo" in gate) redirect(gate.redirectTo)
        return <p className="text-sm">{gate.message}</p>
    }
    const leaders = directoryOrder(await gate.store.listLeaderConsented(consentVersion("leader")))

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
