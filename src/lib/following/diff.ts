export type DiffRow = {
    symbol: string
    quantity: number
    unitPrice: number | null
    included: boolean
}

export type DiffChange =
    | { kind: "open"; symbol: string }
    | { kind: "close"; symbol: string }
    | { kind: "split"; symbol: string; factor: number }

export type DiffResult =
    | { ok: true; changes: DiffChange[] }
    | { ok: false; reason: "missing" | "invalid" }

const SPLIT_FACTORS = [2, 3, 4, 5, 10, 1.5, 0.5, 1 / 3, 0.25, 0.2, 0.1, 2 / 3]

function closeEnough(actual: number, expected: number): boolean {
    if (!Number.isFinite(actual) || !Number.isFinite(expected) || expected === 0) return false
    return Math.abs(actual - expected) / Math.abs(expected) <= 0.02
}

function indexRows(rows: DiffRow[]): Map<string, DiffRow> | null {
    const map = new Map<string, DiffRow>()
    for (const row of rows) {
        if (!row.symbol || !Number.isFinite(row.quantity) || row.quantity < 0) return null
        if (map.has(row.symbol)) return null
        if (row.quantity > 0) map.set(row.symbol, row)
    }
    return map
}

function splitFactor(previous: DiffRow, next: DiffRow): number | null {
    if (previous.unitPrice == null || next.unitPrice == null) return null
    if (previous.unitPrice <= 0 || next.unitPrice <= 0 || previous.quantity <= 0) return null
    const quantityRatio = next.quantity / previous.quantity
    const priceRatio = next.unitPrice / previous.unitPrice
    for (const factor of SPLIT_FACTORS) {
        if (closeEnough(quantityRatio, factor) && closeEnough(priceRatio, 1 / factor)) return factor
    }
    return null
}

/**
 * Opens and closes come from whether the brokerage still reports the symbol.
 * A symbol that is withheld today (illiquid, wrong type, missing Plutox price)
 * stays in `next` with included false and does not become a close.
 * A split, judged from our prices, is not an open or a close.
 */
export function diffHoldings(previous: DiffRow[] | null, next: DiffRow[] | null): DiffResult {
    if (!previous || !next) return { ok: false, reason: "missing" }
    const before = indexRows(previous)
    const after = indexRows(next)
    if (!before || !after) return { ok: false, reason: "invalid" }

    const changes: DiffChange[] = []
    for (const [symbol, row] of after) {
        const prior = before.get(symbol)
        if (!prior) {
            if (row.included) changes.push({ kind: "open", symbol })
            continue
        }
        const factor = splitFactor(prior, row)
        if (factor != null) changes.push({ kind: "split", symbol, factor })
    }
    for (const [symbol, row] of before) {
        if (!after.has(symbol) && row.included) changes.push({ kind: "close", symbol })
    }
    changes.sort((a, b) => a.symbol.localeCompare(b.symbol) || a.kind.localeCompare(b.kind))
    return { ok: true, changes }
}
