"use client"

import * as React from "react"
import { createPortal } from "react-dom"

import { placePopover, toggleHelp } from "./formatOutput"
import { HELP_COPY, type HelpId } from "./helpCopy"

const PANEL_WIDTH = 288
const PANEL_MAX_HEIGHT = 220

export function useSingleHelp() {
    const [help, setHelp] = React.useState<{ id: HelpId; anchor: HTMLButtonElement } | null>(null)

    const toggle = React.useCallback((id: HelpId, node: HTMLButtonElement) => {
        setHelp((current) => {
            const next = toggleHelp(current?.id ?? null, id)
            return next ? { id: next as HelpId, anchor: node } : null
        })
    }, [])

    const close = React.useCallback(() => setHelp(null), [])

    React.useEffect(() => {
        if (!help) return
        const anchor = help.anchor

        function onKey(event: KeyboardEvent) {
            if (event.key === "Escape") close()
        }
        function onPointerDown(event: PointerEvent) {
            const target = event.target
            if (!(target instanceof Node)) return
            const panel = document.getElementById("calculator-help")
            if (target instanceof Element && target.closest("[data-help-button]")) return
            if (panel?.contains(target) || anchor.contains(target)) return
            close()
        }

        document.addEventListener("keydown", onKey)
        document.addEventListener("pointerdown", onPointerDown)
        return () => {
            document.removeEventListener("keydown", onKey)
            document.removeEventListener("pointerdown", onPointerDown)
        }
    }, [help, close])

    return { openId: help?.id ?? null, anchor: help?.anchor ?? null, toggle }
}

export function HelpButton({
    id,
    label,
    open,
    onToggle,
}: {
    id: HelpId
    label: string
    open: boolean
    onToggle: (id: HelpId, node: HTMLButtonElement) => void
}) {
    return (
        <button
            type="button"
            data-help-button=""
            aria-expanded={open}
            aria-controls={open ? "calculator-help" : undefined}
            aria-label={`Explain ${label}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                onToggle(id, event.currentTarget)
            }}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border text-[11px] font-bold normal-case tracking-normal text-muted-foreground"
        >
            ?
        </button>
    )
}

export function HelpPanel({
    id,
    anchor,
}: {
    id: HelpId | null
    anchor: HTMLButtonElement | null
}) {
    const [box, setBox] = React.useState<{ top: number; left: number; width: number } | null>(null)

    React.useLayoutEffect(() => {
        if (!id || !anchor) {
            setBox(null)
            return
        }
        const rect = anchor.getBoundingClientRect()
        setBox(
            placePopover(
                { top: rect.top, bottom: rect.bottom, left: rect.left },
                { width: window.innerWidth, height: window.innerHeight },
                { width: PANEL_WIDTH, height: PANEL_MAX_HEIGHT }
            )
        )
    }, [id, anchor])

    if (!id || !box || typeof document === "undefined") return null

    return createPortal(
        <div
            id="calculator-help"
            role="dialog"
            aria-label={id}
            style={{ top: box.top, left: box.left, width: box.width, maxHeight: PANEL_MAX_HEIGHT }}
            className="fixed z-50 overflow-y-auto rounded-lg border border-border bg-background px-3 py-2 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-foreground shadow-lg"
        >
            {HELP_COPY[id]}
        </div>,
        document.body
    )
}
