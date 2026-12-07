import type { MarketQuote } from "@/lib/quotes/market-quote"

/** Shown on the page and locked by the brand test. */
export const PERSPECTIVE_DISCLAIMER = "Prices may be delayed and are not advice."

export const INDEX_COLUMN = "Symbol"

export const DAY_RANGE = "Day range %"
export const ABS_CHANGE = "Abs change %"
export const DAY_SPREAD = "Day spread"

/**
 * ExprTK expressions evaluated inside Perspective on every `table.update`.
 * Day range % is where the last price sits between the session low and high.
 */
export const EXPRESSIONS: Record<string, string> = {
    [DAY_RANGE]:
        'if ("Day high" != "Day low") { ("Price" - "Day low") / ("Day high" - "Day low") * 100 } else { 0 }',
    [ABS_CHANGE]: 'if ("Change %" < 0) { -1 * "Change %" } else { "Change %" }',
    [DAY_SPREAD]: '"Day high" - "Day low"',
}

export const TABLE_SCHEMA = {
    Symbol: "string",
    Name: "string",
    Exchange: "string",
    Currency: "string",
    Price: "float",
    Change: "float",
    "Change %": "float",
    "Day high": "float",
    "Day low": "float",
    Volume: "float",
    "Market cap": "float",
    Updated: "datetime",
} as const

export interface PerspectiveRow {
    Symbol: string
    Name: string
    Exchange: string
    Currency: string
    Price: number
    Change: number | null
    "Change %": number | null
    "Day high": number | null
    "Day low": number | null
    Volume: number | null
    "Market cap": number | null
    Updated: number | null
}

export function toPerspectiveRow(quote: MarketQuote): PerspectiveRow {
    const updated = quote.asOf ? new Date(quote.asOf).getTime() : null
    return {
        Symbol: quote.symbol,
        Name: quote.name,
        Exchange: quote.exchange,
        Currency: quote.currency,
        Price: quote.price,
        Change: quote.change,
        "Change %": quote.changePct,
        "Day high": quote.dayHigh,
        "Day low": quote.dayLow,
        Volume: quote.volume,
        "Market cap": quote.marketCap,
        Updated: updated !== null && Number.isFinite(updated) ? updated : null,
    }
}

const priceFormat = {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
}

const signedFormat = {
    ...priceFormat,
    signDisplay: "always",
}

const countFormat = {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
    useGrouping: "always",
}

const compactFormat = {
    notation: "compact",
    compactDisplay: "short",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
}

const GRID_COLUMNS_CONFIG = {
    Price: { number_format: priceFormat },
    Change: { number_format: signedFormat, bg_mode: "pulse" },
    "Change %": { number_format: signedFormat, bg_mode: "pulse" },
    "Day high": { number_format: priceFormat },
    "Day low": { number_format: priceFormat },
    "Day range %": { number_format: priceFormat },
    "Abs change %": { number_format: priceFormat },
    "Day spread": { number_format: priceFormat },
    Volume: { number_format: countFormat },
    "Market cap": { number_format: compactFormat },
}

const GRID_PLUGIN = {
    scroll_lock: true,
    edit_mode: "READ_ONLY",
}

export type PresetId = "grid" | "movers" | "bars" | "exchange"

export interface PerspectivePreset {
    id: PresetId
    label: string
    description: string
    config: Record<string, unknown>
}

const cleared = {
    split_by: [] as string[],
    filter: [] as unknown[],
    expressions: EXPRESSIONS,
}

export const PRESETS: PerspectivePreset[] = [
    {
        id: "grid",
        label: "Live grid",
        description: "Every column, updated in place",
        config: {
            ...cleared,
            plugin: "Datagrid",
            title: "Live grid",
            group_by: [],
            columns: [
                "Symbol",
                "Name",
                "Exchange",
                "Currency",
                "Price",
                "Change",
                "Change %",
                "Day high",
                "Day low",
                "Day range %",
                "Day spread",
                "Volume",
                "Market cap",
                "Updated",
            ],
            sort: [["Symbol", "asc"]],
            aggregates: {},
            plugin_config: GRID_PLUGIN,
            columns_config: GRID_COLUMNS_CONFIG,
        },
    },
    {
        id: "movers",
        label: "Top movers",
        description: "Largest change % first, up or down",
        config: {
            ...cleared,
            plugin: "Datagrid",
            title: "Top movers",
            group_by: [],
            columns: ["Symbol", "Name", "Exchange", "Price", "Change", "Change %", "Abs change %", "Volume"],
            sort: [["Change %", "desc abs"]],
            aggregates: {},
            plugin_config: GRID_PLUGIN,
            columns_config: GRID_COLUMNS_CONFIG,
        },
    },
    {
        id: "bars",
        label: "Change % bars",
        description: "One bar per symbol",
        config: {
            ...cleared,
            plugin: "Y Bar",
            title: "Change %",
            group_by: ["Symbol"],
            columns: ["Change %"],
            sort: [["Change %", "desc"]],
            aggregates: { "Change %": "avg" },
            plugin_config: {},
            columns_config: null,
        },
    },
    {
        id: "exchange",
        label: "By exchange",
        description: "Averages and totals grouped by venue",
        config: {
            ...cleared,
            plugin: "Datagrid",
            title: "By exchange",
            group_by: ["Exchange"],
            columns: ["Symbol", "Price", "Change %", "Volume", "Market cap"],
            sort: [["Exchange", "asc"]],
            aggregates: {
                Symbol: "count",
                Price: "avg",
                "Change %": "avg",
                Volume: "sum",
                "Market cap": "sum",
            },
            plugin_config: GRID_PLUGIN,
            columns_config: GRID_COLUMNS_CONFIG,
        },
    },
]

export function presetById(id: PresetId): PerspectivePreset {
    const preset = PRESETS.find((item) => item.id === id)
    if (!preset) throw new Error(`Unknown preset ${id}`)
    return preset
}

export function perspectiveTheme(resolvedTheme: string | undefined): "Pro Dark" | "Pro Light" {
    return resolvedTheme === "light" ? "Pro Light" : "Pro Dark"
}

/** Drop plugin styling if a restore rejects it, and keep the layout. */
export function presetWithoutStyle(config: Record<string, unknown>): Record<string, unknown> {
    return { ...config, columns_config: null, plugin_config: {} }
}
