import { describe, expect, it } from "vitest"

import { CURRENT_TOKEN_KEY_VERSION, decryptToken, encryptToken, openToken, sealToken, tokenKey } from "@/lib/following/token-crypto"

const KEY = Buffer.alloc(32, 7).toString("base64")
const OTHER = Buffer.alloc(32, 9).toString("base64")
const PREVIOUS = Buffer.alloc(32, 3).toString("base64")

describe("token encryption", () => {
    it("round-trips access and refresh tokens with a version prefix and a fresh IV", () => {
        const env = { TOKEN_ENCRYPTION_KEY: KEY }
        const access = sealToken("access-token-secret-value", env)
        const refreshA = sealToken("refresh-token-secret-value", env)
        const refreshB = sealToken("refresh-token-secret-value", env)

        expect(access.startsWith(`${CURRENT_TOKEN_KEY_VERSION}:`)).toBe(true)
        expect(refreshA).not.toBe(refreshB)
        expect(access).not.toContain("access-token-secret-value")
        expect(refreshA).not.toContain("refresh-token-secret-value")
        expect(openToken(access, env)).toBe("access-token-secret-value")
        expect(openToken(refreshA, env)).toBe("refresh-token-secret-value")
        expect(openToken(refreshB, env)).toBe("refresh-token-secret-value")
    })

    it("rejects a tampered ciphertext and a wrong key", () => {
        const sealed = sealToken("refresh-token-secret-value", { TOKEN_ENCRYPTION_KEY: KEY })
        const parts = sealed.split(":")
        const flipped = Buffer.from(parts[3], "base64")
        flipped[0] ^= 0xff
        parts[3] = flipped.toString("base64")
        expect(() => openToken(parts.join(":"), { TOKEN_ENCRYPTION_KEY: KEY })).toThrow(/could not be read/)
        expect(() => openToken(sealed, { TOKEN_ENCRYPTION_KEY: OTHER })).toThrow(/could not be read/)
    })

    it("fails closed without a key outside mock mode", () => {
        expect(() => sealToken("access-token-secret-value", {})).toThrow(/TOKEN_ENCRYPTION_KEY is required/)
        expect(() => openToken("plain-access-token", {})).toThrow(/TOKEN_ENCRYPTION_KEY is required/)
        expect(() => tokenKey("v1", { TOKEN_ENCRYPTION_KEY: Buffer.alloc(16).toString("base64") })).toThrow(/32 bytes/)
    })

    it("leaves mock tokens readable when no key is configured", () => {
        const env = { SNAPTRADE_MOCK: "1" }
        expect(sealToken("mock:mock-avery", env)).toBe("mock:mock-avery")
        expect(openToken("mock-refresh:mock-avery", env)).toBe("mock-refresh:mock-avery")
    })

    it("opens an older key version after rotation", () => {
        const previous = tokenKey("v1", { TOKEN_ENCRYPTION_KEY: PREVIOUS })
        const current = tokenKey("v1", { TOKEN_ENCRYPTION_KEY: KEY })
        if (!previous || !current) throw new Error("keys missing")
        const stored = encryptToken("refresh-token-secret-value", previous, "v1")
        const rewritten = encryptToken("refresh-token-secret-value", current, "v2")
        const keys = { v1: previous, v2: current }
        expect(stored.startsWith("v1:")).toBe(true)
        expect(rewritten.startsWith("v2:")).toBe(true)
        expect(decryptToken(stored, keys)).toBe("refresh-token-secret-value")
        expect(decryptToken(rewritten, keys)).toBe("refresh-token-secret-value")
        expect(openToken(rewritten, { TOKEN_ENCRYPTION_KEY: OTHER, TOKEN_ENCRYPTION_KEY_V2: KEY })).toBe(
            "refresh-token-secret-value"
        )
        expect(openToken(stored, { TOKEN_ENCRYPTION_KEY: PREVIOUS, TOKEN_ENCRYPTION_KEY_V2: KEY })).toBe(
            "refresh-token-secret-value"
        )
    })
})
