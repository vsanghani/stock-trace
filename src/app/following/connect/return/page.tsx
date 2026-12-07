import { redirect } from "next/navigation"

import { syncLinkedBroker } from "@/app/following/actions"
import { STRINGS } from "@/lib/following/copy"
import { requireTester } from "@/lib/following/runtime"

export const dynamic = "force-dynamic"

export default async function ConnectReturnPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
    const gate = await requireTester()
    if (!gate.ok) {
        if ("redirectTo" in gate) redirect(gate.redirectTo)
        return <p className="text-sm">{gate.message}</p>
    }
    const query = await searchParams
    let message: string = STRINGS.brokerFailed
    if (query.status === "SUCCESS") {
        await syncLinkedBroker(gate.user.id)
        message = STRINGS.brokerSaved
    } else if (query.status === "ABANDONED") {
        message = STRINGS.brokerCancelled
    }

    return (
        <div className="space-y-4">
            <h1 className="text-3xl font-bold tracking-tight">{STRINGS.linkBrokerage}</h1>
            <p className="text-sm leading-relaxed">{message}</p>
        </div>
    )
}
