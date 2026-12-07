import { NextResponse } from "next/server"

import { establishSession, publicDisplayName, recordConsent } from "@/lib/following/auth"
import { allowlist, followingEnabled, SESSION_COOKIE, SESSION_DAYS } from "@/lib/following/config"
import { verifySnapTradeIdToken } from "@/lib/following/oidc"
import { getBroker, getStore } from "@/lib/following/runtime"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

function signIn(origin: string, code: string) {
    return NextResponse.redirect(new URL(`/following/sign-in?error=${code}`, origin))
}

export async function GET(request: Request) {
    const url = new URL(request.url)
    if (!followingEnabled()) return NextResponse.redirect(new URL("/", url.origin))

    const state = url.searchParams.get("state")
    if (!state) return signIn(url.origin, "expired")

    try {
        const store = await getStore()
        const attempt = await store.consumeAttempt(state, new Date())
        if (!attempt) return signIn(url.origin, "expired")
        const oauthError = url.searchParams.get("error")
        if (oauthError === "access_denied") return signIn(url.origin, "cancelled")
        if (oauthError) return signIn(url.origin, "failed")
        const code = url.searchParams.get("code")
        if (!code) return signIn(url.origin, "failed")

        const broker = await getBroker()
        const tokens = await broker.exchangeCode({
            code,
            codeVerifier: attempt.codeVerifier,
            redirectUri: `${url.origin}/following/auth/callback`,
        })
        if (!tokens.idToken) return signIn(url.origin, "failed")
        const audience = process.env.SNAPTRADE_CLIENT_ID?.trim() ?? ""
        const claims = await verifySnapTradeIdToken(tokens.idToken, { audience, nonce: attempt.nonce })
        const now = new Date()
        const session = await establishSession({
            store,
            email: claims.email,
            emailVerified: claims.emailVerified,
            sub: claims.sub,
            displayName: claims.name,
            allowlist: allowlist().emails,
            now,
        })
        if (!session.ok) {
            const reason = session.error === "cap" ? "cap" : session.error === "unverified" ? "unverified" : session.error === "email-in-use" ? "email" : "denied"
            return signIn(url.origin, reason)
        }
        await recordConsent({
            store,
            userId: session.user.id,
            kind: "snaptrade_terms",
            accepted: true,
            at: attempt.termsAcceptedAt,
        })
        await store.saveGrant({
            userId: session.user.id,
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
            expiresAt: new Date(now.getTime() + tokens.expiresIn * 1000).toISOString(),
            scope: tokens.scope,
            updatedAt: now.toISOString(),
        })
        const nextPath = publicDisplayName(session.user.displayName) ? "/following/consent/tester" : "/following/name"
        const response = NextResponse.redirect(new URL(nextPath, url.origin))
        response.cookies.set(SESSION_COOKIE, session.sessionId, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/",
            maxAge: 60 * 60 * 24 * SESSION_DAYS,
        })
        return response
    } catch {
        console.error("[plutox] following sign-in failed")
        return signIn(url.origin, "failed")
    }
}
