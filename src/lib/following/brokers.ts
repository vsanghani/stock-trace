import { BROKER_CONNECTION_TYPE, SNAPTRADE_SCOPE } from "@/lib/following/config"
import { currentBrokerBook } from "@/lib/following/fixtures"
import { normalizeSymbol } from "@/lib/following/eligibility"

export type BrokerPosition = {
    symbol: string
    quantity: number
}

export type BrokerAccount = {
    id: string
    brokerName: string
    authorizationId: string
}

export type BrokerFetch =
    | { ok: true; accounts: BrokerAccount[]; positions: BrokerPosition[] }
    | { ok: false; reason: "missing" | "error" }

export type RefreshResult =
    | { ok: true; accessToken: string; refreshToken: string; expiresIn: number; scope: string }
    | { ok: false; kind: "transient" | "invalid" }

export type TokenSet = {
    accessToken: string
    refreshToken: string
    expiresIn: number
    scope: string
    idToken: string | null
}

export interface BrokerClient {
    readonly mode: "mock" | "live"
    authorizationUrl(input: {
        redirectUri: string
        state: string
        codeChallenge: string
        nonce: string
    }): string
    exchangeCode(input: { code: string; codeVerifier: string; redirectUri: string }): Promise<TokenSet>
    refresh(refreshToken: string): Promise<RefreshResult>
    connectionPortalUrl(input: { accessToken: string; redirectUri: string }): Promise<string>
    fetchHoldings(accessToken: string): Promise<BrokerFetch>
}

export function aggregatePositions(raw: { symbol: string; quantity: number }[]): BrokerPosition[] {
    const totals = new Map<string, number>()
    for (const row of raw) {
        const symbol = normalizeSymbol(row.symbol)
        if (!symbol || !Number.isFinite(row.quantity) || row.quantity <= 0) continue
        totals.set(symbol, (totals.get(symbol) ?? 0) + row.quantity)
    }
    return [...totals.entries()].map(([symbol, quantity]) => ({ symbol, quantity }))
}

function asRecord(value: unknown): Record<string, unknown> | null {
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null
}

function readSymbol(value: unknown): string | null {
    const record = asRecord(value)
    if (!record) return null
    if (typeof record.raw_symbol === "string") return record.raw_symbol
    if (typeof record.symbol === "string") return record.symbol
    if (record.symbol && typeof record.symbol === "object") return readSymbol(record.symbol)
    if (typeof record.description === "string" && /^[A-Za-z][A-Za-z0-9.]{0,9}$/.test(record.description)) {
        return record.description
    }
    return null
}

function readList(body: unknown): unknown[] | null {
    if (Array.isArray(body)) return body
    const record = asRecord(body)
    if (!record) return null
    for (const key of ["results", "data", "positions", "accounts"]) {
        if (Array.isArray(record[key])) return record[key]
    }
    return null
}

/** Positions keep symbol and quantity only. Brokerage prices are discarded. */
export function positionsFromPayload(body: unknown): BrokerPosition[] | null {
    const list = readList(body)
    if (!list) return null
    const raw: { symbol: string; quantity: number }[] = []
    for (const item of list) {
        const record = asRecord(item)
        if (!record) continue
        const symbol = readSymbol(record.symbol) ?? (typeof record.symbol === "string" ? record.symbol : null)
        const quantity = typeof record.units === "number" ? record.units : typeof record.quantity === "number" ? record.quantity : null
        if (!symbol || quantity == null) continue
        raw.push({ symbol, quantity })
    }
    return aggregatePositions(raw)
}

export function accountsFromPayload(body: unknown): BrokerAccount[] | null {
    const list = readList(body)
    if (!list) return null
    const accounts: BrokerAccount[] = []
    for (const item of list) {
        const record = asRecord(item)
        if (!record || typeof record.id !== "string") continue
        const kind = String(record.kind ?? "").toLowerCase()
        if (kind && kind !== "investment" && kind !== "brokerage") continue
        const brokerage = asRecord(record.brokerage)
        const brokerName =
            (typeof record.institution_name === "string" && record.institution_name) ||
            (brokerage && typeof brokerage.name === "string" && brokerage.name) ||
            (typeof record.name === "string" && record.name) ||
            "Brokerage"
        const authorizationId =
            (typeof record.brokerage_authorization === "string" && record.brokerage_authorization) || record.id
        accounts.push({ id: record.id, brokerName, authorizationId })
    }
    return accounts
}

export class MockBrokerClient implements BrokerClient {
    readonly mode = "mock" as const

    authorizationUrl(): string {
        return "/following/sign-in"
    }

    async exchangeCode(): Promise<TokenSet> {
        throw new Error("Mock sign-in does not exchange a code")
    }

    async refresh(refreshToken: string): Promise<RefreshResult> {
        return {
            ok: true,
            accessToken: refreshToken.replace("mock-refresh:", "mock:"),
            refreshToken,
            expiresIn: 3600,
            scope: SNAPTRADE_SCOPE,
        }
    }

    async connectionPortalUrl(): Promise<string> {
        return `/following/connect/return?status=SUCCESS&connection_id=example-connection`
    }

    async fetchHoldings(accessToken: string): Promise<BrokerFetch> {
        if (!accessToken.startsWith("mock:")) return { ok: false, reason: "missing" }
        const book = currentBrokerBook(accessToken.slice("mock:".length))
        if (!book) return { ok: false, reason: "missing" }
        const sub = accessToken.slice("mock:".length)
        return {
            ok: true,
            accounts: [
                {
                    id: `acct_${sub}`,
                    brokerName: "Example Broker",
                    authorizationId: `auth_${sub}`,
                },
            ],
            positions: book.map((row) => ({ symbol: row.symbol, quantity: row.quantity })),
        }
    }
}

export function portalBody(redirectUri: string): { connectionType: typeof BROKER_CONNECTION_TYPE; customRedirect: string; immediateRedirect: true } {
    return {
        connectionType: BROKER_CONNECTION_TYPE,
        customRedirect: redirectUri,
        immediateRedirect: true,
    }
}
