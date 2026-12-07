import { fill, STRINGS } from "@/lib/following/copy"

export function formatWeight(pct: number): string {
    if (!Number.isFinite(pct)) return ""
    const rounded = Math.round(pct * 100) / 100
    const text = rounded.toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1")
    return `${text}%`
}

export function formatFloor(amount: number): string {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount)
}

export function formatAsAt(iso: string): string {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return ""
    const day = new Intl.DateTimeFormat("en-GB", {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        year: "numeric",
    }).format(date)
    const time = new Intl.DateTimeFormat("en-GB", {
        timeZone: "UTC",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    }).format(date)
    return `${day}, ${time} UTC`
}

export function formatJoined(iso: string): string {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return ""
    const day = new Intl.DateTimeFormat("en-GB", {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        year: "numeric",
    }).format(date)
    return fill(STRINGS.joined, { date: day })
}

export function positionChangeSentence(input: {
    name: string
    symbol: string
    kind: "open" | "close"
    weightPct: number
    capturedAt: string
}): string {
    const template = input.kind === "open" ? STRINGS.alertOpen : STRINGS.alertClose
    return fill(template, {
        name: input.name,
        symbol: input.symbol,
        weight: formatWeight(input.weightPct),
        asAt: formatAsAt(input.capturedAt),
    })
}
