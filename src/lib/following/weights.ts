export type WeightedHolding = {
    symbol: string
    quantity: number
    unitPrice: number
}

export type WeightRow = {
    symbol: string
    weightPct: number
}

/**
 * Weight is quantity times our unit price, divided by the same total.
 * Brokerage prices and market values are not inputs.
 */
export function holdingWeights(rows: WeightedHolding[]): WeightRow[] {
    const usable = rows.filter(
        (row) =>
            row.symbol &&
            Number.isFinite(row.quantity) &&
            row.quantity > 0 &&
            Number.isFinite(row.unitPrice) &&
            row.unitPrice > 0
    )
    const total = usable.reduce((sum, row) => sum + row.quantity * row.unitPrice, 0)
    if (total <= 0) return []

    const rounded = usable.map((row) => ({
        symbol: row.symbol,
        weightPct: Math.round(((row.quantity * row.unitPrice) / total) * 100 * 100) / 100,
    }))
    const drift = Math.round((100 - rounded.reduce((sum, row) => sum + row.weightPct, 0)) * 100) / 100
    if (rounded.length > 0 && drift !== 0) {
        let index = 0
        for (let i = 1; i < rounded.length; i++) {
            if (rounded[i].weightPct > rounded[index].weightPct) index = i
        }
        rounded[index] = {
            ...rounded[index],
            weightPct: Math.round((rounded[index].weightPct + drift) * 100) / 100,
        }
    }
    return rounded.sort((a, b) => a.symbol.localeCompare(b.symbol))
}
