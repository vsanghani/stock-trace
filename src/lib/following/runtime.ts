import { cache } from "react"
import { cookies } from "next/headers"

import { MockBrokerClient, type BrokerClient } from "@/lib/following/brokers"
import { consentIsCurrent } from "@/lib/following/consent"
import { CONSENT_VERSIONS } from "@/lib/following/copy"
import {
    allowlist,
    crossUserSharingEnabled,
    databaseUrl,
    followingEnabled,
    SESSION_COOKIE,
    snaptradeMock,
    storageMode,
} from "@/lib/following/config"
import { publicDisplayName } from "@/lib/following/auth"
import { STRINGS } from "@/lib/following/copy"
import { seedMockCatalog } from "@/lib/following/fixtures"
import { getMemoryStore, resetMemoryStoreForTests } from "@/lib/following/memory-store"
import { FixturePriceSource, YahooPriceSource, type PriceSource } from "@/lib/following/prices"
import { FollowingStorageError, type FollowingStore, type User } from "@/lib/following/types"

const seedState = globalThis as { __plutoxFollowingSeed?: Promise<void> }

export function resetFollowingRuntimeForTests(): void {
    seedState.__plutoxFollowingSeed = undefined
    resetMemoryStoreForTests()
}

export const getStore = cache(async (): Promise<FollowingStore> => {
    const mode = storageMode()
    if (mode === "unconfigured") throw new FollowingStorageError(STRINGS.storageMissing)
    const store =
        mode === "neon"
            ? new (await import("@/lib/following/neon-store")).NeonFollowingStore()
            : getMemoryStore()
    if (snaptradeMock()) {
        if (!seedState.__plutoxFollowingSeed) {
            seedState.__plutoxFollowingSeed = seedMockCatalog(store, new Date(), allowlist().emails).catch((error: unknown) => {
                seedState.__plutoxFollowingSeed = undefined
                throw error
            })
        }
        await seedState.__plutoxFollowingSeed
    }
    return store
})

export async function getBroker(): Promise<BrokerClient> {
    if (snaptradeMock()) return new MockBrokerClient()
    const clientId = process.env.SNAPTRADE_CLIENT_ID?.trim()
    const clientSecret = process.env.SNAPTRADE_CONSUMER_KEY?.trim()
    if (!clientId || !clientSecret) throw new FollowingStorageError(STRINGS.snaptradeNotConfigured)
    const { LiveBrokerClient } = await import("@/lib/following/snaptrade-live")
    return new LiveBrokerClient({ clientId, clientSecret })
}

export function getPrices(): PriceSource {
    return snaptradeMock() ? new FixturePriceSource() : new YahooPriceSource()
}

export function usingTemporaryStorage(): boolean {
    return storageMode() === "memory" && !databaseUrl()
}

function cookieOptions() {
    return {
        httpOnly: true,
        sameSite: "lax" as const,
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
    }
}

export async function setSessionCookie(sessionId: string): Promise<void> {
    const jar = await cookies()
    jar.set(SESSION_COOKIE, sessionId, cookieOptions())
}

export async function clearSessionCookie(): Promise<void> {
    const jar = await cookies()
    jar.set(SESSION_COOKIE, "", { ...cookieOptions(), maxAge: 0 })
}

export const getCurrentUser = cache(async (): Promise<User | null> => {
    const jar = await cookies()
    const sessionId = jar.get(SESSION_COOKIE)?.value
    if (!sessionId) return null
    try {
        const store = await getStore()
        const session = await store.getSession(sessionId)
        if (!session || new Date(session.expiresAt).getTime() <= Date.now()) return null
        const user = await store.getUser(session.userId)
        if (!user || !allowlist().emails.includes(user.email)) return null
        return user
    } catch {
        return null
    }
})

export type TesterGate =
    | { ok: true; store: FollowingStore; user: User }
    | { ok: false; redirectTo: string }
    | { ok: false; message: string }

export async function requireTester(): Promise<TesterGate> {
    if (!followingEnabled()) {
        const { notFound } = await import("next/navigation")
        notFound()
    }
    let store: FollowingStore
    try {
        store = await getStore()
    } catch (error) {
        if (error instanceof FollowingStorageError) return { ok: false, message: error.message }
        throw error
    }
    const user = await getCurrentUser()
    if (!user) return { ok: false, redirectTo: "/following/sign-in" }
    const tester = await store.getConsent(user.id, "tester", CONSENT_VERSIONS.tester)
    if (!consentIsCurrent(tester, "tester")) return { ok: false, redirectTo: "/following/consent/tester" }
    return { ok: true, store, user }
}

export async function requireNamedTester(): Promise<TesterGate> {
    const gate = await requireTester()
    if (!gate.ok) return gate
    if (!publicDisplayName(gate.user.displayName)) {
        return { ok: false, redirectTo: "/following/name" }
    }
    return gate
}

export function sharingWithOthersEnabled(): boolean {
    return crossUserSharingEnabled()
}
