import Link from "next/link"

import { beginConnect } from "@/app/following/actions"
import { publicDisplayName } from "@/lib/following/auth"
import { consentIsCurrent } from "@/lib/following/consent"
import { minAvgDollarVolume } from "@/lib/following/config"
import { CONSENT_VERSIONS, fill, STRINGS } from "@/lib/following/copy"
import { formatFloor } from "@/lib/following/format"
import { FollowingStorageError } from "@/lib/following/types"
import { getCurrentUser, getStore, usingTemporaryStorage } from "@/lib/following/runtime"

export const dynamic = "force-dynamic"

export default async function FollowingHomePage() {
    const user = await getCurrentUser()
    let storageNote: string | null = null
    let broker: string = STRINGS.brokerMissing
    let leaderVersion: string | null = null
    try {
        if (user) {
            const store = await getStore()
            const connections = await store.listConnections(user.id)
            const linked = connections.find((connection) => connection.status === "connected")
            const attention = connections.find((connection) => connection.status === "error")
            if (linked) broker = fill(STRINGS.brokerLinked, { broker: linked.brokerName })
            else if (attention) broker = STRINGS.brokerAttention
            const consent = await store.getConsent(user.id, "leader", CONSENT_VERSIONS.leader)
            leaderVersion = consentIsCurrent(consent, "leader") ? consent?.version ?? null : null
        }
    } catch (error) {
        storageNote = error instanceof FollowingStorageError ? error.message : STRINGS.storageMissing
    }

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold tracking-tight">{STRINGS.overviewTitle}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">{STRINGS.overviewIntro}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">{STRINGS.overviewDetail}</p>
            <p className="text-sm leading-relaxed">{STRINGS.overviewNoTrades}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">{STRINGS.overviewInvite}</p>
            <p className="text-sm text-muted-foreground">{fill(STRINGS.floor, { floor: formatFloor(minAvgDollarVolume()) })}</p>
            {usingTemporaryStorage() ? <p className="text-sm text-muted-foreground">{STRINGS.storageTemporary}</p> : null}
            {storageNote ? <p className="text-sm">{storageNote}</p> : null}
            {user ? (
                <section className="space-y-3 rounded-xl border border-border p-4">
                    {publicDisplayName(user.displayName) ? (
                        <p className="text-sm">{fill(STRINGS.signedInAs, { name: publicDisplayName(user.displayName) ?? "" })}</p>
                    ) : (
                        <Link href="/following/name" className="block text-sm font-medium underline-offset-4 hover:underline">
                            {STRINGS.chooseNameTitle}
                        </Link>
                    )}
                    <p className="text-sm">{broker}</p>
                    <p className="text-sm text-muted-foreground">{STRINGS.linkHelp}</p>
                    <form action={beginConnect}>
                        <button type="submit" className="text-sm font-medium underline-offset-4 hover:underline">
                            {STRINGS.linkBrokerage}
                        </button>
                    </form>
                    {leaderVersion ? (
                        <p className="text-sm">{fill(STRINGS.youAgreed, { version: leaderVersion })}</p>
                    ) : (
                        <Link href="/following/consent/leader" className="block text-sm font-medium underline-offset-4 hover:underline">
                            {STRINGS.agreeToShow}
                        </Link>
                    )}
                    <Link href="/following/data" className="block text-sm font-medium underline-offset-4 hover:underline">
                        {STRINGS.deleteData}
                    </Link>
                </section>
            ) : (
                <Link href="/following/sign-in" className="inline-flex text-sm font-medium underline-offset-4 hover:underline">
                    {STRINGS.signInLink}
                </Link>
            )}
        </div>
    )
}
