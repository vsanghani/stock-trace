import { redirect } from "next/navigation"

import { deleteMyBrokerageData, disconnectBrokerage } from "@/app/following/actions"
import { STRINGS } from "@/lib/following/copy"
import { errorMessage } from "@/lib/following/notices"
import { requireTester } from "@/lib/following/runtime"

export const dynamic = "force-dynamic"

export default async function DataPage({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string }> }) {
    const gate = await requireTester()
    if (!gate.ok) {
        if ("redirectTo" in gate) redirect(gate.redirectTo)
        return <p className="text-sm">{gate.message}</p>
    }
    const query = await searchParams
    const notice =
        query.notice === "disconnected" ? STRINGS.disconnectDone : query.notice === "deleted" ? STRINGS.deleteDone : undefined

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold tracking-tight">{STRINGS.deleteData}</h1>
            <p className="text-sm leading-relaxed">{STRINGS.deletionNotice}</p>
            {notice ? <p className="text-sm">{notice}</p> : null}
            {errorMessage(query.error) ? (
                <p role="alert" className="text-sm text-destructive">
                    {errorMessage(query.error)}
                </p>
            ) : null}
            <form action={disconnectBrokerage}>
                <button type="submit" className="rounded-lg border border-border px-3 py-2 text-sm font-medium">
                    {STRINGS.disconnectBrokerage}
                </button>
            </form>
            <form action={deleteMyBrokerageData}>
                <button type="submit" className="rounded-lg border border-border px-3 py-2 text-sm font-medium">
                    {STRINGS.deleteData}
                </button>
            </form>
        </div>
    )
}
