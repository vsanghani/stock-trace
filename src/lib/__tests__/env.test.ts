import { afterEach, describe, expect, it, vi } from "vitest"

import {
    CLERK_ENV_KEYS,
    OPTIONAL_ENV_KEYS,
    clerkConfigured,
    missingClerkKeys,
    resetEnvWarningForTests,
    warnMissingEnv,
} from "@/lib/env"

afterEach(() => {
    resetEnvWarningForTests()
    vi.restoreAllMocks()
})

describe("clerk env", () => {
    it("treats blank strings as missing", () => {
        expect(
            missingClerkKeys({
                NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "  ",
                CLERK_SECRET_KEY: "",
            })
        ).toEqual([...CLERK_ENV_KEYS])
        expect(clerkConfigured({ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk", CLERK_SECRET_KEY: "sk" })).toBe(
            true
        )
    })

    it("names only the key that is absent", () => {
        expect(
            missingClerkKeys({
                NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_example",
            })
        ).toEqual(["CLERK_SECRET_KEY"])
    })

    it("warns once and does not throw", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
        const source = { NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "", CLERK_SECRET_KEY: undefined }

        expect(warnMissingEnv(source)).toEqual([...CLERK_ENV_KEYS])
        expect(warnMissingEnv(source)).toEqual([...CLERK_ENV_KEYS])
        expect(warn).toHaveBeenCalledTimes(1)
        expect(String(warn.mock.calls[0][0])).toContain("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY")
        expect(String(warn.mock.calls[0][0])).toContain("CLERK_SECRET_KEY")
    })

    it("stays quiet when both Clerk keys are set", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
        expect(
            warnMissingEnv({
                NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_example",
                CLERK_SECRET_KEY: "sk_test_example",
            })
        ).toEqual([])
        expect(warn).not.toHaveBeenCalled()
    })

    it("keeps optional data keys out of the required list", () => {
        expect(OPTIONAL_ENV_KEYS).toEqual([
            "NEXT_PUBLIC_SITE_URL",
            "OPENROUTER_API_KEY",
            "ALPHA_VANTAGE_API_KEY",
            "FMP_API_KEY",
            "NEXT_PUBLIC_CLERK_SIGN_IN_URL",
            "NEXT_PUBLIC_CLERK_SIGN_UP_URL",
            "NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL",
            "NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL",
        ])
        expect(CLERK_ENV_KEYS).not.toEqual(expect.arrayContaining([...OPTIONAL_ENV_KEYS]))
    })
})
