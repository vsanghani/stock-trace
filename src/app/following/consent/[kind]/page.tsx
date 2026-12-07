import { notFound, redirect } from "next/navigation"

import { agreeLeader, agreeSnapTrade, agreeTester } from "@/app/following/actions"
import { ConsentForm } from "@/components/following/consent-form"
import { consentIsCurrent } from "@/lib/following/consent"
import { CONSENT_VERSIONS, type ConsentKind, STRINGS } from "@/lib/following/copy"
import { errorMessage } from "@/lib/following/notices"
import { getCurrentUser, getStore } from "@/lib/following/runtime"

export const dynamic = "force-dynamic"

const PAGES: Record<
    string,
    { kind: ConsentKind; title: string; body: string; checkbox: string; action: (formData: FormData) => void | Promise<void> }
> = {
    tester: {
        kind: "tester",
        title: STRINGS.testerConsentTitle,
        body: STRINGS.testerConsentBody,
        checkbox: STRINGS.testerCheckbox,
        action: agreeTester,
    },
    leader: {
        kind: "leader",
        title: STRINGS.leaderConsentTitle,
        body: STRINGS.leaderConsentBody,
        checkbox: STRINGS.leaderCheckbox,
        action: agreeLeader,
    },
    snaptrade: {
        kind: "snaptrade_terms",
        title: STRINGS.snaptradeConsentTitle,
        body: STRINGS.snaptradeConsentBody,
        checkbox: STRINGS.snaptradeCheckbox,
        action: agreeSnapTrade,
    },
}

export default async function ConsentPage({
    params,
    searchParams,
}: {
    params: Promise<{ kind: string }>
    searchParams: Promise<{ error?: string }>
}) {
    const { kind } = await params
    const page = PAGES[kind]
    if (!page) notFound()
    const user = await getCurrentUser()
    if (!user) redirect("/following/sign-in")
    const store = await getStore()
    const version = CONSENT_VERSIONS[page.kind]
    const existing = await store.getConsent(user.id, page.kind, version)
    if (consentIsCurrent(existing, page.kind) && page.kind === "tester") redirect("/following")
    const query = await searchParams

    return (
        <div>
            <h1 className="text-3xl font-bold tracking-tight">{page.title}</h1>
            {page.kind === "snaptrade_terms" ? <p className="mt-4 text-sm text-muted-foreground">{STRINGS.needBrokerTerms}</p> : null}
            <ConsentForm
                action={page.action}
                body={page.body}
                checkboxLabel={page.checkbox}
                version={version}
                error={errorMessage(query.error)}
            />
        </div>
    )
}
