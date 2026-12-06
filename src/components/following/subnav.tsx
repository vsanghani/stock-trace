import Link from "next/link"

import { signOutFollowing } from "@/app/following/actions"
import { STRINGS } from "@/lib/following/copy"

export function FollowingSubnav({ signedIn }: { signedIn: boolean }) {
    const linkClass = "text-sm font-medium text-muted-foreground hover:text-foreground"

    return (
        <nav aria-label={STRINGS.featureName} className="mb-8 flex flex-wrap items-center gap-4">
            <Link href="/following" className={linkClass}>
                {STRINGS.featureName}
            </Link>
            <Link href="/following/directory" className={linkClass}>
                {STRINGS.directoryLink}
            </Link>
            <Link href="/following/alerts" className={linkClass}>
                {STRINGS.alertsLink}
            </Link>
            {signedIn ? (
                <form action={signOutFollowing}>
                    <button type="submit" className={linkClass}>
                        {STRINGS.signOut}
                    </button>
                </form>
            ) : (
                <Link href="/following/sign-in" className={linkClass}>
                    {STRINGS.signInLink}
                </Link>
            )}
        </nav>
    )
}
