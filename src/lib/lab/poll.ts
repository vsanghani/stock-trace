/** Inside the 10–15s window the board is allowed to poll. */
export const POLL_INTERVAL_MS = 12_000

export const POLL_INTERVAL_MIN_MS = 10_000
export const POLL_INTERVAL_MAX_MS = 15_000

export function pollSchedule(state: { paused: boolean; documentHidden: boolean }): {
    active: boolean
    intervalMs: number
} {
    return {
        active: !state.paused && !state.documentHidden,
        intervalMs: POLL_INTERVAL_MS,
    }
}

export function formatPolledAt(iso: string, timeZone?: string): string {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return "Unknown time"
    try {
        return new Intl.DateTimeFormat("en-GB", {
            timeZone: timeZone || undefined,
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
            second: "2-digit",
            hour12: true,
            timeZoneName: "short",
        }).format(date)
    } catch {
        return new Intl.DateTimeFormat("en-GB", {
            timeZone: "UTC",
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
            second: "2-digit",
            hour12: true,
            timeZoneName: "short",
        }).format(date)
    }
}

export function pollStatus(state: {
    paused: boolean
    hidden: boolean
    lastUpdated: string | null
    timeZone?: string
}): string {
    if (state.paused) return "Paused"
    if (state.hidden) return "Paused while this tab is hidden"
    if (!state.lastUpdated) return "Waiting for prices"
    return `Updated ${formatPolledAt(state.lastUpdated, state.timeZone)}`
}

export interface PollLoop {
    start(): Promise<void>
    stop(): void
}

/**
 * Polls immediately, then again after `intervalMs`, and only while
 * `isActive()` is true. A failed run still schedules the next tick.
 */
export function createPollLoop(options: {
    intervalMs?: number
    isActive: () => boolean
    run: () => Promise<void> | void
    schedule: (callback: () => void, delayMs: number) => unknown
    cancel: (handle: unknown) => void
}): PollLoop {
    const intervalMs = options.intervalMs ?? POLL_INTERVAL_MS
    let handle: unknown = null
    let stopped = true

    async function tick(): Promise<void> {
        if (stopped || !options.isActive()) return
        try {
            await options.run()
        } catch {
            // The caller records the failure. Keep the cadence.
        }
        if (stopped || !options.isActive()) return
        handle = options.schedule(() => {
            void tick()
        }, intervalMs)
    }

    return {
        start() {
            stopped = false
            if (handle !== null) {
                options.cancel(handle)
                handle = null
            }
            return tick()
        },
        stop() {
            stopped = true
            if (handle !== null) options.cancel(handle)
            handle = null
        },
    }
}
