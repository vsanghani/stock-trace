import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose"

import { SNAPTRADE_ISSUER, SNAPTRADE_JWKS_URL } from "@/lib/following/config"

export type IdentityClaims = {
    sub: string
    email: string
    emailVerified: boolean
    name: string
}

let remoteJwks: JWTVerifyGetKey | null = null

function defaultJwks(): JWTVerifyGetKey {
    if (!remoteJwks) remoteJwks = createRemoteJWKSet(new URL(SNAPTRADE_JWKS_URL))
    return remoteJwks
}

export async function verifySnapTradeIdToken(
    idToken: string,
    expected: { audience: string; nonce: string; jwks?: JWTVerifyGetKey }
): Promise<IdentityClaims> {
    const { payload } = await jwtVerify(idToken, expected.jwks ?? defaultJwks(), {
        algorithms: ["RS256"],
        issuer: SNAPTRADE_ISSUER,
        audience: expected.audience,
        requiredClaims: ["sub", "exp", "iat", "nonce"],
        maxTokenAge: "5m",
    })
    if (payload.nonce !== expected.nonce) throw new Error("ID token nonce mismatch")
    if (typeof payload.sub !== "string" || !payload.sub) throw new Error("ID token is missing a subject")
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : ""
    const rawName = typeof payload.name === "string" ? payload.name.trim() : ""
    const name = rawName.includes("@") ? "" : rawName.slice(0, 40)
    return {
        sub: payload.sub,
        email,
        emailVerified: payload.email_verified === true,
        name,
    }
}
