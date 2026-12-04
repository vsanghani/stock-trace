/**
 * Two-decimal display for calculator outputs.
 * Full precision stays in the pricing module; this is presentation only.
 * A non-zero value that rounds to 0.00 is shown as "<0.01" or ">-0.01".
 */
export function formatOutput(value: number): string {
    if (!Number.isFinite(value)) return "—"
    const rounded = Math.round(value * 100) / 100
    if (rounded === 0 && value !== 0) {
        return value > 0 ? "<0.01" : ">-0.01"
    }
    return rounded.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })
}

/** Click the same help again to close it. Clicking another help replaces it. */
export function toggleHelp(current: string | null, id: string): string | null {
    return current === id ? null : id
}

export interface PopoverBox {
    top: number
    left: number
    width: number
}

/** Keep a popover inside the viewport, including a 390px-wide phone. */
export function placePopover(
    anchor: { top: number; bottom: number; left: number },
    viewport: { width: number; height: number },
    panel: { width: number; height: number }
): PopoverBox {
    const margin = 8
    const width = Math.min(panel.width, Math.max(0, viewport.width - margin * 2))
    let left = anchor.left
    if (left + width > viewport.width - margin) left = viewport.width - margin - width
    if (left < margin) left = margin

    let top = anchor.bottom + 6
    if (top + panel.height > viewport.height - margin) {
        top = Math.max(margin, anchor.top - panel.height - 6)
    }
    return { top, left, width }
}
