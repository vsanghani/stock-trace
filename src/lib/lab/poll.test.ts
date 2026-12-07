import { describe, expect, it } from "vitest"

import {
    POLL_INTERVAL_MAX_MS,
    POLL_INTERVAL_MIN_MS,
    POLL_INTERVAL_MS,
    createPollLoop,
    formatPolledAt,
    pollSchedule,
    pollStatus,
} from "./poll"

describe("poll schedule", () => {
    it("polls every 12 seconds only while the tab is visible and not paused", () => {
        expect(POLL_INTERVAL_MS).toBe(12_000)
        expect(POLL_INTERVAL_MS).toBeGreaterThanOrEqual(POLL_INTERVAL_MIN_MS)
        expect(POLL_INTERVAL_MS).toBeLessThanOrEqual(POLL_INTERVAL_MAX_MS)
        expect(pollSchedule({ paused: false, documentHidden: false })).toEqual({
            active: true,
            intervalMs: 12_000,
        })
        expect(pollSchedule({ paused: true, documentHidden: false }).active).toBe(false)
        expect(pollSchedule({ paused: false, documentHidden: true }).active).toBe(false)
    })

    it("describes the last successful poll", () => {
        expect(pollStatus({ paused: true, hidden: false, lastUpdated: null })).toBe("Paused")
        expect(pollStatus({ paused: false, hidden: true, lastUpdated: null })).toBe(
            "Paused while this tab is hidden"
        )
        expect(pollStatus({ paused: false, hidden: false, lastUpdated: null })).toBe("Waiting for prices")
        expect(
            pollStatus({
                paused: false,
                hidden: false,
                lastUpdated: "2026-12-07T05:49:00.000Z",
                timeZone: "UTC",
            })
        ).toBe("Updated 7 Dec 2026, 5:49:00 am UTC")
        expect(formatPolledAt("not-a-date")).toBe("Unknown time")
    })
})

describe("createPollLoop", () => {
    it("runs immediately, then on the interval, and stops when inactive", async () => {
        const calls: number[] = []
        let active = true
        let queued: (() => void) | null = null
        let delay = 0
        const loop = createPollLoop({
            intervalMs: POLL_INTERVAL_MS,
            isActive: () => active,
            run: async () => {
                calls.push(calls.length + 1)
            },
            schedule: (callback, ms) => {
                delay = ms
                queued = callback
                return 7
            },
            cancel: () => {
                queued = null
            },
        })

        await loop.start()
        expect(calls).toEqual([1])
        expect(delay).toBe(12_000)
        expect(queued).not.toBeNull()

        active = false
        queued!()
        await Promise.resolve()
        expect(calls).toEqual([1])

        active = true
        await loop.start()
        expect(calls).toEqual([1, 2])
        loop.stop()
        expect(queued).toBeNull()
    })

    it("schedules the next tick after a failed run", async () => {
        let scheduled = false
        const loop = createPollLoop({
            isActive: () => true,
            run: async () => {
                throw new Error("network")
            },
            schedule: () => {
                scheduled = true
                return 1
            },
            cancel: () => undefined,
        })
        await loop.start()
        expect(scheduled).toBe(true)
        loop.stop()
    })
})
