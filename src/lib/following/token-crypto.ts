import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

import { snaptradeMock, type Env } from "@/lib/following/config"
import { FollowingStorageError } from "@/lib/following/types"

/** New rows use this prefix. Older prefixes stay readable after a rotation. */
export const CURRENT_TOKEN_KEY_VERSION = "v1"

const IV_BYTES = 12

export class TokenEncryptionError extends FollowingStorageError {
    constructor(message: string) {
        super(message)
        this.name = "TokenEncryptionError"
    }
}

/**
 * `TOKEN_ENCRYPTION_KEY` is the current key. A stored value starts with its key
 * version (`v1:...`). After rotation, point `TOKEN_ENCRYPTION_KEY` at the new
 * key, set `CURRENT_TOKEN_KEY_VERSION` to `v2`, and keep the previous key in
 * `TOKEN_ENCRYPTION_KEY_V1` so existing rows still open.
 */
function envNameForVersion(version: string): string {
    if (version === CURRENT_TOKEN_KEY_VERSION) return "TOKEN_ENCRYPTION_KEY"
    return `TOKEN_ENCRYPTION_KEY_${version.toUpperCase()}`
}

function decodeKey(value: string | undefined, name: string): Buffer | null {
    const trimmed = value?.trim()
    if (!trimmed) return null
    const key = Buffer.from(trimmed, "base64")
    if (key.length !== 32) {
        throw new TokenEncryptionError(`${name} must be 32 bytes of base64`)
    }
    return key
}

export function tokenKey(version: string, env: Env = process.env): Buffer | null {
    return decodeKey(env[envNameForVersion(version)], envNameForVersion(version))
}

export function encryptToken(plaintext: string, key: Buffer, version: string = CURRENT_TOKEN_KEY_VERSION): string {
    const iv = randomBytes(IV_BYTES)
    const cipher = createCipheriv("aes-256-gcm", key, iv)
    const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()])
    const tag = cipher.getAuthTag()
    return [version, iv.toString("base64"), tag.toString("base64"), ciphertext.toString("base64")].join(":")
}

export function decryptToken(stored: string, keys: Readonly<Record<string, Buffer>>): string {
    const parts = stored.split(":")
    if (parts.length !== 4 || !parts[0] || !parts[1] || !parts[2] || !parts[3]) {
        throw new TokenEncryptionError("Stored brokerage token could not be read")
    }
    const [version, ivB64, tagB64, dataB64] = parts
    const key = keys[version]
    if (!key) throw new TokenEncryptionError("TOKEN_ENCRYPTION_KEY is required")
    try {
        const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"))
        decipher.setAuthTag(Buffer.from(tagB64, "base64"))
        return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8")
    } catch {
        throw new TokenEncryptionError("Stored brokerage token could not be read")
    }
}

function keysFromEnv(env: Env): Record<string, Buffer> {
    const keys: Record<string, Buffer> = {}
    const current = tokenKey(CURRENT_TOKEN_KEY_VERSION, env)
    if (current) keys[CURRENT_TOKEN_KEY_VERSION] = current
    for (const [name, value] of Object.entries(env)) {
        const match = /^TOKEN_ENCRYPTION_KEY_(V\d+)$/.exec(name)
        if (!match || typeof value !== "string") continue
        const version = match[1].toLowerCase()
        if (version === CURRENT_TOKEN_KEY_VERSION) continue
        const key = decodeKey(value, name)
        if (key) keys[version] = key
    }
    return keys
}

export function sealToken(plaintext: string, env: Env = process.env): string {
    const key = tokenKey(CURRENT_TOKEN_KEY_VERSION, env)
    if (!key) {
        if (snaptradeMock(env)) return plaintext
        throw new TokenEncryptionError("TOKEN_ENCRYPTION_KEY is required")
    }
    return encryptToken(plaintext, key, CURRENT_TOKEN_KEY_VERSION)
}

export function openToken(stored: string, env: Env = process.env): string {
    const parts = stored.split(":")
    if (parts.length !== 4 || !parts[0] || !parts[1] || !parts[2] || !parts[3]) {
        if (snaptradeMock(env)) return stored
        throw new TokenEncryptionError("TOKEN_ENCRYPTION_KEY is required")
    }
    return decryptToken(stored, keysFromEnv(env))
}
