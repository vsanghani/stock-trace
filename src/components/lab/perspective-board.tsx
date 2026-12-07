"use client"

import "@perspective-dev/viewer/dist/css/themes.css"
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import { Pause, Play, Plus, X } from "lucide-react"
import { useTheme } from "next-themes"

import { PERSPECTIVE_WASM } from "@/lib/lab/perspective-assets"
import { createPollLoop, pollSchedule, pollStatus } from "@/lib/lab/poll"
import {
    PERSPECTIVE_DISCLAIMER,
    PRESETS,
    TABLE_SCHEMA,
    INDEX_COLUMN,
    perspectiveTheme,
    presetById,
    presetWithoutStyle,
    toPerspectiveRow,
    type PresetId,
} from "@/lib/lab/perspective-view"
import {
    addWatchSymbol,
    parseWatchlist,
    removeWatchSymbol,
    serializeWatchlist,
    WATCHLIST_STORAGE_KEY,
} from "@/lib/lab/watchlist"
import { readQuoteBatch } from "@/lib/quotes/market-quote"

interface LiveTable {
    update(rows: object[]): Promise<void>
    remove(keys: string[]): Promise<void>
    delete(): Promise<void>
}

interface LiveClient {
    table(schema: Record<string, string>, options?: { index?: string }): Promise<LiveTable>
    terminate(): void
}

interface LiveViewer extends HTMLElement {
    load(table: LiveTable): Promise<void>
    restore(config: Record<string, unknown>): Promise<void>
    delete(): Promise<void>
}

async function waitForPlugins() {
    // These elements register themselves, then call registerPlugin once
    // <perspective-viewer> exists. init() defines that element before it
    // resolves, so the plugins are attached by the time these promises settle.
    // getPlugin() is not a readiness check: it throws until a panel is active.
    await customElements.whenDefined("perspective-viewer")
    await customElements.whenDefined("perspective-viewer-datagrid")
    await customElements.whenDefined("perspective-viewer-charts-y-bar")
    await new Promise((resolve) => setTimeout(resolve, 0))
}

async function applyView(viewer: LiveViewer, preset: PresetId, theme: "Pro Dark" | "Pro Light") {
    const config = { ...presetById(preset).config, theme }
    try {
        await viewer.restore(config)
    } catch (error) {
        console.error("Perspective preset failed, retrying without column styles", error)
        await viewer.restore({ ...presetWithoutStyle(presetById(preset).config), theme })
    }
}

export function PerspectiveBoard() {
    const { resolvedTheme } = useTheme()
    const hostRef = useRef<HTMLDivElement>(null)
    const viewerRef = useRef<LiveViewer | null>(null)
    const tableRef = useRef<LiveTable | null>(null)
    const clientRef = useRef<LiveClient | null>(null)
    const knownRef = useRef<Set<string>>(new Set())
    const symbolsRef = useRef<string[]>([])
    const pausedRef = useRef(false)
    const hiddenRef = useRef(false)
    const themeRef = useRef(perspectiveTheme(undefined))
    const presetRef = useRef<PresetId>("grid")
    const readyOnce = useRef(false)
    const bootGeneration = useRef(0)

    const [symbols, setSymbols] = useState<string[]>(() => {
        if (typeof window === "undefined") return parseWatchlist(null)
        return parseWatchlist(window.localStorage.getItem(WATCHLIST_STORAGE_KEY))
    })
    const [draft, setDraft] = useState("")
    const [formError, setFormError] = useState<string | null>(null)
    const [preset, setPreset] = useState<PresetId>("grid")
    const [paused, setPaused] = useState(false)
    const [hidden, setHidden] = useState(false)
    const [ready, setReady] = useState(false)
    const [statusNote, setStatusNote] = useState("Loading the market board…")
    const [lastUpdated, setLastUpdated] = useState<string | null>(null)
    const [feedError, setFeedError] = useState<string | null>(null)

    symbolsRef.current = symbols
    pausedRef.current = paused
    hiddenRef.current = hidden
    themeRef.current = perspectiveTheme(resolvedTheme)
    presetRef.current = preset

    const sync = useCallback(async () => {
        const table = tableRef.current
        if (!table) return
        const wanted = symbolsRef.current
        if (wanted.length === 0) {
            const dropped = [...knownRef.current]
            if (dropped.length > 0) await table.remove(dropped)
            knownRef.current.clear()
            setFeedError(null)
            return
        }

        try {
            const response = await fetch(`/api/quote?tickers=${encodeURIComponent(wanted.join(","))}`, {
                cache: "no-store",
            })
            const batch = readQuoteBatch(await response.json())
            const rows = batch.quotes.map((quote) => toPerspectiveRow(quote))
            if (rows.length > 0) await table.update(rows)
            const keep = new Set(wanted)
            const dropped = [...knownRef.current].filter((symbol) => !keep.has(symbol))
            if (dropped.length > 0) await table.remove(dropped)
            for (const row of rows) knownRef.current.add(row.Symbol)
            for (const symbol of dropped) knownRef.current.delete(symbol)
            setLastUpdated(batch.fetchedAt)
            setFeedError(batch.errors.length > 0 ? batch.errors.map((error) => error.error).join(" ") : null)
            if (!response.ok && rows.length === 0) {
                setFeedError(batch.errors[0]?.error ?? "No prices returned")
            }
        } catch (error) {
            setFeedError(error instanceof Error ? error.message : "No prices returned")
        }
    }, [])

    useEffect(() => {
        window.localStorage.setItem(WATCHLIST_STORAGE_KEY, serializeWatchlist(symbols))
    }, [symbols])

    useEffect(() => {
        const host = hostRef.current
        if (!host) return
        const mount: HTMLDivElement = host
        const known = knownRef.current
        const token = bootGeneration.current + 1
        bootGeneration.current = token
        const viewer = document.createElement("perspective-viewer") as LiveViewer
        viewer.setAttribute("aria-label", "Market board")
        viewer.style.width = "100%"
        viewer.style.height = "100%"

        async function boot() {
            const [{ init }, clientMod] = await Promise.all([
                import("@perspective-dev/viewer"),
                import("@perspective-dev/client"),
            ])
            await Promise.all([
                import("@perspective-dev/viewer-datagrid"),
                import("@perspective-dev/viewer-charts"),
            ])
            await init({
                server: () => fetch(PERSPECTIVE_WASM.server),
                viewer: () => fetch(PERSPECTIVE_WASM.viewer),
            })
            await waitForPlugins()
            if (bootGeneration.current !== token) return

            const client = await (clientMod as { worker?: () => Promise<LiveClient> }).worker?.()
            if (!client) throw new Error("Perspective did not start a worker")
            const table = await client.table({ ...TABLE_SCHEMA }, { index: INDEX_COLUMN })
            if (bootGeneration.current !== token) {
                await table.delete()
                client.terminate()
                return
            }

            clientRef.current = client
            tableRef.current = table
            viewerRef.current = viewer
            mount.appendChild(viewer)
            await viewer.load(table)
            await applyView(viewer, presetRef.current, themeRef.current)
            if (bootGeneration.current !== token) return
            setReady(true)
            setStatusNote("")
        }

        boot().catch((error: unknown) => {
            if (bootGeneration.current !== token) return
            console.error(error)
            setStatusNote(error instanceof Error ? error.message : "The market board failed to load")
        })

        return () => {
            bootGeneration.current += 1
            setReady(false)
            const currentViewer = viewerRef.current
            const table = tableRef.current
            const client = clientRef.current
            viewerRef.current = null
            tableRef.current = null
            clientRef.current = null
            known.clear()
            currentViewer?.remove()
            void currentViewer?.delete().catch(() => undefined)
            void table?.delete().catch(() => undefined)
            try {
                client?.terminate()
            } catch {
                // The worker may already be gone.
            }
        }
    }, [])

    useEffect(() => {
        if (!ready) return
        const loop = createPollLoop({
            isActive: () =>
                pollSchedule({
                    paused: pausedRef.current,
                    documentHidden: hiddenRef.current || document.hidden,
                }).active,
            run: () => sync(),
            schedule: (callback, delayMs) => window.setTimeout(callback, delayMs),
            cancel: (handle) => window.clearTimeout(handle as number),
        })
        void loop.start()
        return () => loop.stop()
    }, [ready, paused, hidden, sync])

    useEffect(() => {
        if (!ready) return
        if (!readyOnce.current) {
            readyOnce.current = true
            return
        }
        void sync()
    }, [symbols, ready, sync])

    useEffect(() => {
        function onVisibility() {
            const next = document.hidden
            hiddenRef.current = next
            setHidden(next)
        }
        document.addEventListener("visibilitychange", onVisibility)
        return () => document.removeEventListener("visibilitychange", onVisibility)
    }, [])

    useEffect(() => {
        const viewer = viewerRef.current
        if (!viewer || !ready) return
        void viewer.restore({ theme: themeRef.current })
    }, [resolvedTheme, ready])

    function onAdd(event: FormEvent) {
        event.preventDefault()
        const result = addWatchSymbol(symbols, draft)
        setFormError(result.error)
        if (result.error) return
        setSymbols(result.symbols)
        setDraft("")
    }

    async function onPreset(id: PresetId) {
        setPreset(id)
        const viewer = viewerRef.current
        if (!viewer) return
        try {
            await applyView(viewer, id, themeRef.current)
        } catch (error) {
            setFeedError(error instanceof Error ? error.message : "Could not switch the view")
        }
    }

    const theme = themeRef.current
    const polling = pollSchedule({ paused, documentHidden: hidden }).active
    const updatedLabel = pollStatus({ paused, hidden, lastUpdated })

    return (
        <div className="space-y-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Preset views">
                    {PRESETS.map((item) => {
                        const selected = item.id === preset
                        return (
                            <button
                                key={item.id}
                                type="button"
                                aria-pressed={selected}
                                title={item.description}
                                onClick={() => void onPreset(item.id)}
                                className={
                                    selected
                                        ? "rounded-full bg-foreground px-3 py-1.5 text-sm font-medium text-background"
                                        : "rounded-full border border-border px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
                                }
                            >
                                {item.label}
                            </button>
                        )
                    })}
                </div>
                <div className="flex items-center gap-3">
                    <p className="text-sm text-muted-foreground" aria-live="polite">
                        <span
                            className={`mr-2 inline-block h-2 w-2 rounded-full ${polling ? "bg-emerald-500" : "bg-muted-foreground/50"}`}
                            aria-hidden="true"
                        />
                        {statusNote || updatedLabel}
                    </p>
                    <button
                        type="button"
                        aria-pressed={paused}
                        onClick={() => setPaused((value) => !value)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-medium hover:bg-secondary/60"
                    >
                        {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
                        {paused ? "Resume" : "Pause"}
                    </button>
                </div>
            </div>

            <form onSubmit={onAdd} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label htmlFor="lab-ticker" className="text-sm font-medium">
                    Add ticker
                </label>
                <input
                    id="lab-ticker"
                    value={draft}
                    onChange={(event) => {
                        setDraft(event.target.value)
                        setFormError(null)
                    }}
                    placeholder="AAPL or BHP.AX"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none sm:max-w-xs"
                />
                <button
                    type="submit"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-foreground px-3 text-sm font-medium text-background"
                >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add
                </button>
                {formError ? (
                    <p className="text-sm text-destructive" role="alert">
                        {formError}
                    </p>
                ) : null}
            </form>

            <ul className="flex flex-wrap gap-2" aria-label="Watchlist">
                {symbols.map((symbol) => (
                    <li key={symbol}>
                        <button
                            type="button"
                            onClick={() => setSymbols((current) => removeWatchSymbol(current, symbol))}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/40 px-2.5 py-1 font-mono text-xs hover:bg-secondary"
                            aria-label={`Remove ${symbol}`}
                        >
                            {symbol}
                            <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                    </li>
                ))}
            </ul>

            {feedError ? (
                <p className="text-sm text-destructive" role="alert">
                    {feedError}
                </p>
            ) : null}

            <p className="text-sm text-muted-foreground">
                {PERSPECTIVE_DISCLAIMER} Exchange prints on this feed can lag by several minutes. Switching a
                preset replaces the layout. The viewer panel can still change columns, filters, and charts.
            </p>

            <div
                className="glass overflow-hidden rounded-xl"
                style={{ colorScheme: theme === "Pro Light" ? "light" : "dark" }}
            >
                <div ref={hostRef} className="perspective-host" />
            </div>
        </div>
    )
}
