import { createHash, randomBytes, randomUUID } from "node:crypto"

import { SESSION_DAYS, USER_CAP, type ConsentKind } from "@/lib/following/config"
import type { FollowingStore, User } from "@/lib/following/types"

export function slugify(name: string): string {
    const base = name
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40)
    return base || "tester"
}

export function pkcePair(): { verifier: string; challenge: string } {
    const verifier = randomBytes(32).toString("base64url")
    const challenge = createHash("sha256").update(verifier).digest("base64url")
    return { verifier, challenge }
}

export function newState(): string {
    return randomBytes(32).toString("base64url")
}

export type SessionResult =
    | { ok: true; sessionId: string; user: User }
    | { ok: false; error: "unverified" | "denied" | "cap" | "email-in-use" }

export async function establishSession(options: {
    store: FollowingStore
    email: string
    emailVerified: boolean
    sub: string
    displayName: string
    allowlist: string[]
    now: Date
}): Promise<SessionResult> {
    const email = options.email.trim().toLowerCase()
    if (!options.emailVerified || !email.includes("@")) return { ok: false, error: "unverified" }
    if (!options.allowlist.includes(email)) return { ok: false, error: "denied" }

    let user = await options.store.getUserBySub(options.sub)
    if (!user) {
        const byEmail = await options.store.getUserByEmail(email)
        if (byEmail && byEmail.snaptradeSub !== options.sub) return { ok: false, error: "email-in-use" }
        user = byEmail
    }
    if (!user) {
        if ((await options.store.countUsers()) >= USER_CAP) return { ok: false, error: "cap" }
        let slug = slugify(options.displayName || email)
        let suffix = 2
        while (await options.store.getUserBySlug(slug)) {
            slug = `${slugify(options.displayName || email)}-${suffix}`
            suffix += 1
        }
        user = await options.store.insertUser({
            id: randomUUID(),
            snaptradeSub: options.sub,
            email,
            emailVerified: true,
            displayName: (options.displayName || email).slice(0, 80),
            slug,
            createdAt: options.now.toISOString(),
        })
    }

    const expires = new Date(options.now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000)
    const sessionId = await options.store.createSession(user.id, expires.toISOString())
    return { ok: true, sessionId, user }
}

export async function recordConsent(options: {
    store: FollowingStore
    userId: string
    kind: ConsentKind
    version: string
    accepted: boolean
    at: string
}): Promise<{ ok: true; acceptedAt: string } | { ok: false; error: "unchecked" }> {
    if (!options.accepted) return { ok: false, error: "unchecked" }
    const saved = await options.store.saveConsent({
        id: randomUUID(),
        userId: options.userId,
        kind: options.kind,
        version: options.version,
        acceptedAt: options.at,
    })
    return { ok: true, acceptedAt: saved.acceptedAt }
}
