"use server"

import { notFound, redirect } from "next/navigation"

import { establishSession, newState, pkcePair, publicDisplayName, recordConsent } from "@/lib/following/auth"
import { consentIsCurrent } from "@/lib/following/consent"
import {
    allowlist,
    followingEnabled,
    minAvgDollarVolume,
    snaptradeConfigured,
    snaptradeMock,
    SNAPTRADE_SCOPE,
} from "@/lib/following/config"
import { CONSENT_VERSIONS } from "@/lib/following/copy"
import { FIXTURE_PEOPLE } from "@/lib/following/fixtures"
import { siteUrl } from "@/lib/site"
import { clearSessionCookie, getBroker, getCurrentUser, getPrices, getStore, requireTester, setSessionCookie } from "@/lib/following/runtime"
import { syncLeader } from "@/lib/following/sync"
import { SESSION_COOKIE } from "@/lib/following/config"

function noticePath(path: string, code: string): string {
    return `${path}?error=${code}`
}

export async function signInFixture(formData: FormData) {
    if (!followingEnabled() || !snaptradeMock()) notFound()
    if (formData.get("accept") !== "yes") redirect(noticePath("/following/sign-in", "unchecked"))
    let store
    try {
        store = await getStore()
    } catch {
        redirect(noticePath("/following/sign-in", "storage"))
    }
    const email = String(formData.get("email") ?? "").trim().toLowerCase()
    const person = FIXTURE_PEOPLE.find((item) => item.email === email)
    if (!person || !allowlist().emails.includes(email)) redirect(noticePath("/following/sign-in", "denied"))
    const now = new Date()
    const session = await establishSession({
        store,
        email: person.email,
        emailVerified: true,
        sub: person.sub,
        displayName: person.displayName,
        allowlist: allowlist().emails,
        now,
    })
    if (!session.ok) {
        const code = session.error === "cap" ? "cap" : session.error === "email-in-use" ? "email" : "denied"
        redirect(noticePath("/following/sign-in", code))
    }
    await recordConsent({
        store,
        userId: session.user.id,
        kind: "snaptrade_terms",
        accepted: true,
        at: now.toISOString(),
    })
    await store.saveGrant({
        userId: session.user.id,
        accessToken: `mock:${person.sub}`,
        refreshToken: `mock-refresh:${person.sub}`,
        expiresAt: null,
        scope: SNAPTRADE_SCOPE,
        updatedAt: now.toISOString(),
    })
    await setSessionCookie(session.sessionId)
    const tester = await store.getConsent(session.user.id, "tester", CONSENT_VERSIONS.tester)
    if (!publicDisplayName(session.user.displayName)) redirect("/following/name")
    redirect(consentIsCurrent(tester, "tester") ? "/following" : "/following/consent/tester")
}

export async function beginSnapTradeSignIn(formData: FormData) {
    if (!followingEnabled() || snaptradeMock()) notFound()
    if (formData.get("accept") !== "yes") redirect(noticePath("/following/sign-in", "unchecked"))
    if (!snaptradeConfigured()) redirect(noticePath("/following/sign-in", "unconfigured"))
    let store
    try {
        store = await getStore()
    } catch {
        redirect(noticePath("/following/sign-in", "storage"))
    }
    const now = new Date()
    const { verifier, challenge } = pkcePair()
    const state = newState()
    const nonce = newState()
    await store.saveAttempt({
        state,
        codeVerifier: verifier,
        nonce,
        expiresAt: new Date(now.getTime() + 10 * 60 * 1000).toISOString(),
        termsVersion: CONSENT_VERSIONS.snaptrade_terms,
        termsAcceptedAt: now.toISOString(),
    })
    const broker = await getBroker()
    const url = broker.authorizationUrl({
        redirectUri: `${siteUrl().origin}/following/auth/callback`,
        state,
        codeChallenge: challenge,
        nonce,
    })
    redirect(url)
}

async function accept(kind: "tester" | "leader" | "snaptrade_terms", next: string) {
    if (!followingEnabled()) notFound()
    const user = await getCurrentUser()
    if (!user) redirect("/following/sign-in")
    const store = await getStore()
    const saved = await recordConsent({
        store,
        userId: user.id,
        kind,
        accepted: true,
        at: new Date().toISOString(),
    })
    if (!saved.ok) redirect(noticePath(`/following/consent/${kind === "snaptrade_terms" ? "snaptrade" : kind}`, "unchecked"))
    redirect(next)
}

export async function agreeTester(formData: FormData) {
    if (formData.get("accept") !== "yes") redirect(noticePath("/following/consent/tester", "unchecked"))
    await accept("tester", "/following")
}

export async function agreeLeader(formData: FormData) {
    if (formData.get("accept") !== "yes") redirect(noticePath("/following/consent/leader", "unchecked"))
    await accept("leader", "/following")
}

export async function agreeSnapTrade(formData: FormData) {
    if (formData.get("accept") !== "yes") redirect(noticePath("/following/consent/snaptrade", "unchecked"))
    await accept("snaptrade_terms", "/following")
}

export async function beginConnect() {
    const gate = await requireTester()
    if (!gate.ok) {
        if ("redirectTo" in gate) redirect(gate.redirectTo)
        redirect("/following")
    }
    const terms = await gate.store.getConsent(gate.user.id, "snaptrade_terms", CONSENT_VERSIONS.snaptrade_terms)
    if (!consentIsCurrent(terms, "snaptrade_terms")) redirect("/following/consent/snaptrade")
    const grant = await gate.store.getGrant(gate.user.id)
    if (!grant) redirect("/following/sign-in")
    const broker = await getBroker()
    const portal = await broker.connectionPortalUrl({
        accessToken: grant.accessToken,
        redirectUri: `${siteUrl().origin}/following/connect/return`,
    })
    redirect(portal)
}

export async function followPerson(formData: FormData) {
    const gate = await requireTester()
    if (!gate.ok) {
        if ("redirectTo" in gate) redirect(gate.redirectTo)
        redirect("/following")
    }
    const slug = String(formData.get("slug") ?? "")
    const leader = await gate.store.getUserBySlug(slug)
    if (!leader) redirect("/following/directory")
    const consent = await gate.store.getConsent(leader.id, "leader", CONSENT_VERSIONS.leader)
    if (!consentIsCurrent(consent, "leader") || !publicDisplayName(leader.displayName)) redirect("/following/directory")
    const result = await gate.store.follow(gate.user.id, leader.id, new Date().toISOString())
    const notice = result === "ok" || result === "exists" ? "following" : result
    redirect(`/following/leaders/${encodeURIComponent(slug)}?notice=${notice}`)
}

export async function unfollowPerson(formData: FormData) {
    const gate = await requireTester()
    if (!gate.ok) {
        if ("redirectTo" in gate) redirect(gate.redirectTo)
        redirect("/following")
    }
    const slug = String(formData.get("slug") ?? "")
    const leader = await gate.store.getUserBySlug(slug)
    if (!leader) redirect("/following/directory")
    await gate.store.unfollow(gate.user.id, leader.id)
    redirect(`/following/leaders/${encodeURIComponent(slug)}?notice=unfollowed`)
}

export async function signOutFollowing() {
    if (!followingEnabled()) notFound()
    const jarId = (await import("next/headers")).cookies
    const jar = await jarId()
    const sessionId = jar.get(SESSION_COOKIE)?.value
    if (sessionId) {
        try {
            const store = await getStore()
            await store.deleteSession(sessionId)
        } catch {
            // Signing out still clears the cookie when storage is unavailable.
        }
    }
    await clearSessionCookie()
    redirect("/following")
}

export async function saveDisplayName(formData: FormData) {
    if (!followingEnabled()) notFound()
    const user = await getCurrentUser()
    if (!user) redirect("/following/sign-in")
    const chosen = publicDisplayName(String(formData.get("displayName") ?? ""))
    if (!chosen) redirect("/following/name?error=name")
    const store = await getStore()
    await store.updateDisplayName(user.id, chosen)
    const tester = await store.getConsent(user.id, "tester", CONSENT_VERSIONS.tester)
    redirect(consentIsCurrent(tester, "tester") ? "/following" : "/following/consent/tester")
}

export async function disconnectBrokerage() {
    const gate = await requireTester()
    if (!gate.ok) {
        if ("redirectTo" in gate) redirect(gate.redirectTo)
        redirect("/following")
    }
    const grant = await gate.store.getGrant(gate.user.id)
    if (grant && !snaptradeMock()) {
        const clientId = process.env.SNAPTRADE_CLIENT_ID?.trim() ?? ""
        const clientSecret = process.env.SNAPTRADE_CONSUMER_KEY?.trim() ?? ""
        if (!clientId || !clientSecret) redirect("/following/data?error=disconnect")
        const { revokeRefreshToken } = await import("@/lib/following/snaptrade-live")
        const revoked = await revokeRefreshToken({
            clientId,
            clientSecret,
            refreshToken: grant.refreshToken,
        })
        if (!revoked) redirect("/following/data?error=disconnect")
    }
    await gate.store.clearGrant(gate.user.id)
    const now = new Date().toISOString()
    for (const connection of await gate.store.listConnections(gate.user.id)) {
        await gate.store.upsertConnection({ ...connection, status: "disconnected", updatedAt: now })
    }
    redirect("/following/data?notice=disconnected")
}

export async function deleteMyBrokerageData() {
    const gate = await requireTester()
    if (!gate.ok) {
        if ("redirectTo" in gate) redirect(gate.redirectTo)
        redirect("/following")
    }
    const grant = await gate.store.getGrant(gate.user.id)
    if (grant && !snaptradeMock()) {
        const clientId = process.env.SNAPTRADE_CLIENT_ID?.trim() ?? ""
        const clientSecret = process.env.SNAPTRADE_CONSUMER_KEY?.trim() ?? ""
        if (clientId && clientSecret) {
            const { revokeRefreshToken } = await import("@/lib/following/snaptrade-live")
            await revokeRefreshToken({ clientId, clientSecret, refreshToken: grant.refreshToken })
        }
    }
    await gate.store.deleteBrokerageData(gate.user.id)
    redirect("/following/data?notice=deleted")
}

export async function syncLinkedBroker(userId: string) {
    const store = await getStore()
    const user = await store.getUser(userId)
    if (!user) return
    await syncLeader({
        store,
        broker: await getBroker(),
        prices: getPrices(),
        user,
        now: new Date(),
        minDollarVolume: minAvgDollarVolume(),
    })
}
