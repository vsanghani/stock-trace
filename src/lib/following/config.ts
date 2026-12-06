import { userFacingPlaceholders } from "@/lib/following/legal-placeholders"

/**
 * Following is gated by COPY_TRADING_ENABLED and an email allowlist.
 * The flag name is the integration contract. It is not shown in the product.
 *
 * Sign-in uses SnapTrade OpenID Connect when keys are set.
 * SnapTrade publishes discovery at https://api.snaptrade.com/.well-known/openid-configuration
 * (issuer https://api.snaptrade.com, RS256). The authorization scope is
 * `openid profile email read`. SnapTrade requires `read` on every grant.
 * The `trade` scope is never requested. Broker links use connectionType `read`.
 * SNAPTRADE_MOCK=1 uses the same session gate with fixture data and makes no network calls.
 */

export const USER_CAP = 5
export const PUBLISH_DELAY_MS = 24 * 60 * 60 * 1000
export const DEFAULT_MIN_AVG_DOLLAR_VOLUME = 1_000_000
export const SNAPTRADE_SCOPE = "openid profile email read"
export const BROKER_CONNECTION_TYPE = "read" as const
export const SESSION_COOKIE = "plutox_following"
export const SESSION_DAYS = 30

export const SNAPTRADE_ISSUER = "https://api.snaptrade.com"
export const SNAPTRADE_AUTHORIZE_URL = "https://dashboard.snaptrade.com/oauth/authorize"
export const SNAPTRADE_TOKEN_URL = "https://api.snaptrade.com/oauth/token/"
export const SNAPTRADE_REVOCATION_URL = "https://api.snaptrade.com/oauth/revoke_token/"
export const SNAPTRADE_JWKS_URL = "https://api.snaptrade.com/.well-known/jwks.json"
export const SNAPTRADE_API = "https://api.snaptrade.com/api/v1"

export type { ConsentKind } from "@/lib/following/copy"

export type Env = Record<string, string | undefined>

function read(env: Env, key: string): string {
    return env[key]?.trim() ?? ""
}

export function followingRequested(env: Env = process.env): boolean {
    const raw = read(env, "COPY_TRADING_ENABLED").toLowerCase()
    return raw === "1" || raw === "true" || raw === "yes"
}

/**
 * The flag cannot turn the product on outside mock mode while user-facing
 * placeholders such as [ENTITY NAME, ABN] are still in the copy.
 */
export function followingEnabled(env: Env = process.env): boolean {
    if (!followingRequested(env)) return false
    if (!snaptradeMock(env) && userFacingPlaceholders().length > 0) return false
    return true
}

/** Real SnapTrade keys stay private until written consent to share is on file. */
export function snaptradeSharingOnFile(env: Env = process.env): boolean {
    if (snaptradeMock(env)) return true
    if (snaptradeConfigured(env)) return read(env, "SNAPTRADE_SHARING_CONSENT_ON_FILE") === "1"
    return true
}

export function crossUserSharingEnabled(env: Env = process.env): boolean {
    return followingEnabled(env) && snaptradeSharingOnFile(env)
}

export function snaptradeMock(env: Env = process.env): boolean {
    const raw = read(env, "SNAPTRADE_MOCK").toLowerCase()
    return raw === "1" || raw === "true" || raw === "yes"
}

export function allowlist(env: Env = process.env): { emails: string[]; truncated: boolean } {
    const emails = [
        ...new Set(
            read(env, "COPY_TRADING_ALLOWLIST")
                .split(",")
                .map((item) => item.trim().toLowerCase())
                .filter((item) => item.includes("@"))
        ),
    ]
    return {
        emails: emails.slice(0, USER_CAP),
        truncated: emails.length > USER_CAP,
    }
}

export function minAvgDollarVolume(env: Env = process.env): number {
    const raw = read(env, "FOLLOWING_MIN_AVG_DOLLAR_VOLUME")
    if (!raw) return DEFAULT_MIN_AVG_DOLLAR_VOLUME
    const value = Number(raw)
    if (!Number.isFinite(value) || value < 0) return DEFAULT_MIN_AVG_DOLLAR_VOLUME
    return value
}

export function snaptradeConfigured(env: Env = process.env): boolean {
    return Boolean(read(env, "SNAPTRADE_CLIENT_ID") && read(env, "SNAPTRADE_CONSUMER_KEY"))
}

export function databaseUrl(env: Env = process.env): string {
    return read(env, "DATABASE_URL")
}

export type StorageMode = "neon" | "memory" | "unconfigured"

export function storageMode(env: Env = process.env): StorageMode {
    if (databaseUrl(env)) return "neon"
    if (snaptradeMock(env)) return "memory"
    return "unconfigured"
}
