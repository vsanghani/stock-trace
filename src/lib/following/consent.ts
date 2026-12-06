import { createHash } from "node:crypto"

import { CONSENT_VERSIONS, STRINGS, type ConsentKind } from "@/lib/following/copy"

export function consentBody(kind: ConsentKind): string {
    if (kind === "snaptrade_terms") return STRINGS.snaptradeConsentBody
    if (kind === "tester") return STRINGS.testerConsentBody
    return STRINGS.leaderConsentBody
}

export function consentTextHash(kind: ConsentKind): string {
    return createHash("sha256").update(consentBody(kind), "utf8").digest("hex")
}

export function consentIsCurrent(row: { version: string; textHash: string } | null, kind: ConsentKind): boolean {
    if (!row) return false
    return row.version === CONSENT_VERSIONS[kind] && row.textHash === consentTextHash(kind)
}
