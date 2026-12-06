import { notFound } from "next/navigation"

import { FollowingDisclaimer } from "@/components/following/disclaimer"
import { FollowingSubnav } from "@/components/following/subnav"
import { followingEnabled } from "@/lib/following/config"
import { STRINGS } from "@/lib/following/copy"
import { getCurrentUser } from "@/lib/following/runtime"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export const metadata = {
    title: STRINGS.featureName,
    robots: { index: false, follow: false },
}

export default async function FollowingLayout({ children }: { children: React.ReactNode }) {
    if (!followingEnabled()) notFound()
    const user = await getCurrentUser()

    return (
        <div className="container mx-auto max-w-3xl px-4 py-10">
            <FollowingSubnav signedIn={Boolean(user)} />
            <p className="mb-6 rounded-xl border border-border bg-secondary/40 px-4 py-3 text-sm leading-relaxed">
                {STRINGS.bannerShort}
            </p>
            {children}
            <FollowingDisclaimer />
        </div>
    )
}
