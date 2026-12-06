import { STRINGS } from "@/lib/following/copy"

const PLACEHOLDER = /\[[^\]\n]+\]/g

/** Square-bracket gaps such as [ENTITY NAME, ABN] that must be filled before a real launch. */
export function userFacingPlaceholders(
    strings: Record<string, string> = STRINGS
): { key: string; placeholder: string }[] {
    const found: { key: string; placeholder: string }[] = []
    for (const [key, value] of Object.entries(strings)) {
        const matches = value.match(PLACEHOLDER)
        if (!matches) continue
        for (const placeholder of matches) found.push({ key, placeholder })
    }
    return found
}
