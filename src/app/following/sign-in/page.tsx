import { redirect } from "next/navigation"

import { beginSnapTradeSignIn, signInFixture } from "@/app/following/actions"
import { ConsentForm } from "@/components/following/consent-form"
import { allowlist, snaptradeConfigured, snaptradeMock } from "@/lib/following/config"
import { CONSENT_VERSIONS, fill, STRINGS } from "@/lib/following/copy"
import { FIXTURE_PEOPLE } from "@/lib/following/fixtures"
import { errorMessage } from "@/lib/following/notices"
import { getCurrentUser } from "@/lib/following/runtime"

export const dynamic = "force-dynamic"

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
    const user = await getCurrentUser()
    if (user) redirect("/following")
    const query = await searchParams
    const error = errorMessage(query.error)
    const invited = allowlist().emails
    const fixtures = snaptradeMock() ? FIXTURE_PEOPLE.filter((person) => invited.includes(person.email)) : []
    const version = CONSENT_VERSIONS.snaptrade_terms

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold tracking-tight">{STRINGS.signInTitle}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">{STRINGS.signInIntro}</p>
            {error ? (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            ) : null}
            {snaptradeMock() && fixtures.length === 0 ? <p className="text-sm">{STRINGS.signInNone}</p> : null}
            {fixtures.map((person) => (
                <section key={person.id} className="space-y-2">
                    <h2 className="text-lg font-semibold">{fill(STRINGS.continueAs, { name: person.displayName })}</h2>
                    <ConsentForm
                        action={signInFixture}
                        body={STRINGS.snaptradeConsentBody}
                        checkboxLabel={STRINGS.snaptradeCheckbox}
                        version={version}
                        email={person.email}
                    />
                </section>
            ))}
            {!snaptradeMock() ? (
                snaptradeConfigured() ? (
                    <ConsentForm
                        action={beginSnapTradeSignIn}
                        body={STRINGS.snaptradeConsentBody}
                        checkboxLabel={STRINGS.snaptradeCheckbox}
                        version={version}
                    />
                ) : (
                    <p className="text-sm">{STRINGS.snaptradeNotConfigured}</p>
                )
            ) : null}
        </div>
    )
}
