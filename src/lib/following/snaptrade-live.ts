import {
    SNAPTRADE_API,
    SNAPTRADE_AUTHORIZE_URL,
    SNAPTRADE_REVOCATION_URL,
    SNAPTRADE_SCOPE,
    SNAPTRADE_TOKEN_URL,
} from "@/lib/following/config"
import { accountsFromPayload, portalBody, positionsFromPayload, type BrokerClient, type BrokerFetch, type RefreshResult, type TokenSet } from "@/lib/following/brokers"

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>

export class LiveBrokerClient implements BrokerClient {
    readonly mode = "live" as const

    constructor(
        private readonly options: {
            clientId: string
            clientSecret: string
            fetchImpl?: FetchLike
        }
    ) {}

    private fetchImpl: FetchLike = (url, init) => (this.options.fetchImpl ?? fetch)(url, init)

    authorizationUrl(input: { redirectUri: string; state: string; codeChallenge: string; nonce: string }): string {
        const url = new URL(SNAPTRADE_AUTHORIZE_URL)
        url.searchParams.set("response_type", "code")
        url.searchParams.set("client_id", this.options.clientId)
        url.searchParams.set("redirect_uri", input.redirectUri)
        url.searchParams.set("scope", SNAPTRADE_SCOPE)
        url.searchParams.set("state", input.state)
        url.searchParams.set("nonce", input.nonce)
        url.searchParams.set("code_challenge", input.codeChallenge)
        url.searchParams.set("code_challenge_method", "S256")
        return url.toString()
    }

    private basicAuth(): string {
        return `Basic ${Buffer.from(`${this.options.clientId}:${this.options.clientSecret}`).toString("base64")}`
    }

    private async tokenRequest(body: URLSearchParams): Promise<TokenSet> {
        const response = await this.fetchImpl(SNAPTRADE_TOKEN_URL, {
            method: "POST",
            headers: {
                authorization: this.basicAuth(),
                "content-type": "application/x-www-form-urlencoded",
            },
            body,
        })
        if (!response.ok) throw new Error("SnapTrade token request failed")
        const payload = (await response.json()) as Record<string, unknown>
        if (typeof payload.access_token !== "string" || typeof payload.refresh_token !== "string") {
            throw new Error("SnapTrade token request failed")
        }
        return {
            accessToken: payload.access_token,
            refreshToken: payload.refresh_token,
            expiresIn: typeof payload.expires_in === "number" ? payload.expires_in : 3600,
            scope: typeof payload.scope === "string" ? payload.scope : SNAPTRADE_SCOPE,
            idToken: typeof payload.id_token === "string" ? payload.id_token : null,
        }
    }

    async exchangeCode(input: { code: string; codeVerifier: string; redirectUri: string }): Promise<TokenSet> {
        const body = new URLSearchParams({
            grant_type: "authorization_code",
            code: input.code,
            redirect_uri: input.redirectUri,
            code_verifier: input.codeVerifier,
        })
        return this.tokenRequest(body)
    }

    async refresh(refreshToken: string): Promise<RefreshResult> {
        try {
            const tokens = await this.tokenRequest(
                new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken })
            )
            return { ok: true, ...tokens }
        } catch {
            return { ok: false, kind: "transient" }
        }
    }

    async connectionPortalUrl(input: { accessToken: string; redirectUri: string }): Promise<string> {
        const response = await this.fetchImpl(`${SNAPTRADE_API}/snapTrade/login`, {
            method: "POST",
            headers: {
                authorization: `Bearer ${input.accessToken}`,
                "content-type": "application/json",
            },
            body: JSON.stringify(portalBody(input.redirectUri)),
        })
        if (!response.ok) throw new Error("SnapTrade brokerage link failed")
        const payload = (await response.json()) as Record<string, unknown>
        if (typeof payload.redirectURI !== "string") throw new Error("SnapTrade brokerage link failed")
        return payload.redirectURI
    }

    async fetchHoldings(accessToken: string): Promise<BrokerFetch> {
        const accountsResponse = await this.get(accessToken, "/accounts")
        if (!accountsResponse) return { ok: false, reason: "missing" }
        const accounts = accountsFromPayload(accountsResponse)
        if (!accounts) return { ok: false, reason: "missing" }
        const positions: { symbol: string; quantity: number }[] = []
        for (const account of accounts) {
            const body = await this.get(accessToken, `/accounts/${encodeURIComponent(account.id)}/positions`)
            if (!body) return { ok: false, reason: "missing" }
            const parsed = positionsFromPayload(body)
            if (!parsed) return { ok: false, reason: "missing" }
            positions.push(...parsed)
        }
        return { ok: true, accounts, positions }
    }

    private async get(accessToken: string, path: string): Promise<unknown | null> {
        try {
            const response = await this.fetchImpl(`${SNAPTRADE_API}${path}`, {
                headers: { authorization: `Bearer ${accessToken}` },
            })
            if (!response.ok) return null
            return await response.json()
        } catch {
            return null
        }
    }
}

export async function revokeRefreshToken(options: {
    clientId: string
    clientSecret: string
    refreshToken: string
    fetchImpl?: FetchLike
}): Promise<boolean> {
    const doFetch = options.fetchImpl ?? fetch
    const response = await doFetch(SNAPTRADE_REVOCATION_URL, {
        method: "POST",
        headers: {
            authorization: `Basic ${Buffer.from(`${options.clientId}:${options.clientSecret}`).toString("base64")}`,
            "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ token: options.refreshToken, token_type_hint: "refresh_token" }),
    })
    return response.ok
}
