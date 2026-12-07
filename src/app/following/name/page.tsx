import { redirect } from "next/navigation"

import { saveDisplayName } from "@/app/following/actions"
import { publicDisplayName } from "@/lib/following/auth"
import { STRINGS } from "@/lib/following/copy"
import { errorMessage } from "@/lib/following/notices"
import { getCurrentUser } from "@/lib/following/runtime"

export const dynamic = "force-dynamic"

export default async function NamePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
    const user = await getCurrentUser()
    if (!user) redirect("/following/sign-in")
    if (publicDisplayName(user.displayName)) redirect("/following")
    const query = await searchParams

    return (
        <div className="space-y-4">
            <h1 className="text-3xl font-bold tracking-tight">{STRINGS.chooseNameTitle}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">{STRINGS.chooseNameBody}</p>
            {errorMessage(query.error) ? (
                <p role="alert" className="text-sm text-destructive">
                    {errorMessage(query.error)}
                </p>
            ) : null}
            <form action={saveDisplayName} className="space-y-4">
                <label className="block text-sm" htmlFor="display-name">
                    {STRINGS.chooseNameLabel}
                    <input
                        id="display-name"
                        name="displayName"
                        type="text"
                        required
                        autoComplete="nickname"
                        className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2"
                    />
                </label>
                <button type="submit" className="rounded-lg bg-foreground px-3 py-2 text-sm font-medium text-background">
                    {STRINGS.chooseNameSubmit}
                </button>
            </form>
        </div>
    )
}
