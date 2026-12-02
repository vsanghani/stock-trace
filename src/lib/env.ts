/**
 * Environment variables this app reads.
 *
 * Clerk keys are required for sign-in and protected routes. When either is
 * missing, public pages still render and protected routes answer 503.
 * Optional keys enable extra data sources or override the public origin.
 * Vercel injects `VERCEL`, `VERCEL_ENV`, `VERCEL_URL`, and
 * `VERCEL_PROJECT_PRODUCTION_URL`; those are not set in `.env.example`.
 */

export const CLERK_ENV_KEYS = [
    "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
    "CLERK_SECRET_KEY",
] as const

export const OPTIONAL_ENV_KEYS = [
    "NEXT_PUBLIC_SITE_URL",
    "OPENROUTER_API_KEY",
    "ALPHA_VANTAGE_API_KEY",
    "FMP_API_KEY",
    "NEXT_PUBLIC_CLERK_SIGN_IN_URL",
    "NEXT_PUBLIC_CLERK_SIGN_UP_URL",
    "NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL",
    "NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL",
] as const

export type ClerkEnvKey = (typeof CLERK_ENV_KEYS)[number]

type EnvSource = Record<string, string | undefined>

function present(value: string | undefined): boolean {
    return Boolean(value?.trim())
}

/** Clerk keys that are unset or blank. */
export function missingClerkKeys(source: EnvSource = process.env): ClerkEnvKey[] {
    return CLERK_ENV_KEYS.filter((key) => !present(source[key]))
}

export function clerkConfigured(source: EnvSource = process.env): boolean {
    return missingClerkKeys(source).length === 0
}

let warned = false

/** Log missing Clerk keys once per process. Does not throw. */
export function warnMissingEnv(source: EnvSource = process.env): ClerkEnvKey[] {
    const missing = missingClerkKeys(source)
    if (missing.length === 0 || warned) return missing
    warned = true
    console.warn(
        `[plutox] Clerk is not configured. Missing:\n${missing.map((key) => `  - ${key}`).join("\n")}\n` +
            "Public pages will keep serving. Sign-in and protected routes stay unavailable until both Clerk keys are set. See .env.example."
    )
    return missing
}

/** Test hook. Production code never resets the one-time warning. */
export function resetEnvWarningForTests(): void {
    warned = false
}
