import Link from "next/link"
import { notFound, redirect } from "next/navigation"

import { followPerson, unfollowPerson } from "@/app/following/actions"
import { publicDisplayName } from "@/lib/following/auth"
import { consentIsCurrent } from "@/lib/following/consent"
import { crossUserSharingEnabled, minAvgDollarVolume } from "@/lib/following/config"
import { CONSENT_VERSIONS, fill, STRINGS } from "@/lib/following/copy"
import { formatAsAt, formatFloor, formatJoined, formatWeight, positionChangeSentence } from "@/lib/following/format"
import { profileNotice } from "@/lib/following/notices"
import { latestPublished, toPublicHoldings, visibleChanges } from "@/lib/following/publish"
import { requireNamedTester } from "@/lib/following/runtime"

export const dynamic = "force-dynamic"

export default async function LeaderPage({
    params,
    searchParams,
}: {
    params: Promise<{ slug: string }>
    searchParams: Promise<{ notice?: string }>
}) {
    const gate = await requireNamedTester()
    if (!gate.ok) {
        if ("redirectTo" in gate) redirect(gate.redirectTo)
        return <p className="text-sm">{gate.message}</p>
    }
    const { slug } = await params
    const query = await searchParams
    const leader = await gate.store.getUserBySlug(slug)
    const consent = leader ? await gate.store.getConsent(leader.id, "leader", CONSENT_VERSIONS.leader) : null
    if (!leader || !consentIsCurrent(consent, "leader") || !publicDisplayName(leader.displayName)) notFound()

    const self = leader.id === gate.user.id
    if (!self && !crossUserSharingEnabled()) {
        return (
            <div className="space-y-4">
                <h1 className="text-3xl font-bold tracking-tight">{leader.displayName}</h1>
                <p className="text-sm">{STRINGS.sharingOff}</p>
            </div>
        )
    }
    const follow = self ? null : await gate.store.getFollow(gate.user.id, leader.id)
    const canSeeHoldings = self || Boolean(follow)
    const snapshots = canSeeHoldings ? await gate.store.listPublishedSnapshots(leader.id, new Date()) : []
    const latest = latestPublished(snapshots, new Date())
    const holdings = latest ? toPublicHoldings(latest.positions) : []
    const changes = canSeeHoldings
        ? visibleChanges(
              await gate.store.listPublishedChanges([leader.id], new Date()),
              new Date(),
              self ? null : follow?.createdAt ?? null
          )
        : []
    const notice = profileNotice(query.notice, leader.displayName)

    return (
        <div className="space-y-8">
            <div className="space-y-2">
                <p className="text-sm">
                    <Link href="/following/directory" className="text-muted-foreground hover:text-foreground">
                        {STRINGS.backToDirectory}
                    </Link>
                </p>
                <h1 className="text-3xl font-bold tracking-tight">{leader.displayName}</h1>
                <p className="text-sm text-muted-foreground">{formatJoined(leader.createdAt)}</p>
                <p className="text-sm text-muted-foreground">{STRINGS.agreedFact}</p>
            </div>
            {notice ? <p className="text-sm">{notice}</p> : null}
            {!self ? (
                <div className="space-y-3">
                    {!follow ? <p className="text-sm leading-relaxed">{fill(STRINGS.followNote, { name: leader.displayName })}</p> : null}
                    <form action={follow ? unfollowPerson : followPerson}>
                        <input type="hidden" name="slug" value={leader.slug} />
                        <button type="submit" className="rounded-lg border border-border px-3 py-2 text-sm font-medium">
                            {follow ? STRINGS.unfollow : STRINGS.follow}
                        </button>
                    </form>
                </div>
            ) : null}
            {!canSeeHoldings ? <p className="text-sm">{STRINGS.holdingsHidden}</p> : null}
            {canSeeHoldings ? (
                <section className="space-y-3">
                    <h2 className="text-lg font-semibold">{STRINGS.holdingsTitle}</h2>
                    <p className="text-sm text-muted-foreground">{STRINGS.sourceNote}</p>
                    <p className="text-sm text-muted-foreground">{STRINGS.delayNote}</p>
                    <p className="text-sm text-muted-foreground">{fill(STRINGS.floor, { floor: formatFloor(minAvgDollarVolume()) })}</p>
                    {latest ? (
                        <p className="text-sm">{fill(STRINGS.asAt, { asAt: formatAsAt(latest.capturedAt) })}</p>
                    ) : (
                        <p className="text-sm">{STRINGS.noSnapshot}</p>
                    )}
                    {latest && holdings.length === 0 ? <p className="text-sm">{STRINGS.holdingsEmpty}</p> : null}
                    {holdings.length > 0 ? (
                        <table className="w-full text-sm">
                            <caption className="sr-only">{STRINGS.holdingsTitle}</caption>
                            <thead>
                                <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <th scope="col" className="py-2 font-medium">{STRINGS.symbolHeading}</th>
                                    <th scope="col" className="py-2 font-medium">{STRINGS.weightHeading}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {holdings.map((row) => (
                                    <tr key={row.symbol} className="border-t border-border">
                                        <th scope="row" className="py-2 text-left font-mono font-medium">{row.symbol}</th>
                                        <td className="py-2">{formatWeight(row.weightPct)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : null}
                    <p className="text-xs leading-relaxed text-muted-foreground">{STRINGS.method}</p>
                </section>
            ) : null}
            {canSeeHoldings ? (
                <section className="space-y-3">
                    <h2 className="text-lg font-semibold">{STRINGS.changesTitle}</h2>
                    {changes.length === 0 ? (
                        <p className="text-sm">{STRINGS.changesEmpty}</p>
                    ) : (
                        <ul className="space-y-2">
                            {changes.map((change) => (
                                <li key={change.id} className="text-sm">
                                    {positionChangeSentence({
                                        name: leader.displayName,
                                        symbol: change.symbol,
                                        kind: change.kind,
                                        weightPct: change.weightPct,
                                        capturedAt: change.capturedAt,
                                    })}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            ) : null}
        </div>
    )
}
