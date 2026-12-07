import type { ConsentKind } from "@/lib/following/copy"
import type { StoredChange, StoredPosition, StoredSnapshot } from "@/lib/following/publish"

export type User = {
    id: string
    snaptradeSub: string
    email: string
    emailVerified: boolean
    displayName: string
    slug: string
    createdAt: string
}

export type Session = {
    id: string
    userId: string
    expiresAt: string
}

export type OAuthAttempt = {
    state: string
    codeVerifier: string
    nonce: string
    expiresAt: string
    termsVersion: string
    termsAcceptedAt: string
}

export type Grant = {
    userId: string
    accessToken: string
    refreshToken: string
    expiresAt: string | null
    scope: string
    updatedAt: string
}

export type Connection = {
    id: string
    userId: string
    brokerName: string
    authorizationId: string
    accessMode: "read"
    status: "connected" | "disconnected" | "error"
    updatedAt: string
}

export type Consent = {
    id: string
    userId: string
    kind: ConsentKind
    version: string
    textHash: string
    acceptedAt: string
}

export type SnapshotWrite = {
    userId: string
    asOf: string
    capturedAt: string
    positions: StoredPosition[]
}

export type ChangeWrite = {
    leaderId: string
    symbol: string
    kind: "open" | "close"
    weightPct: number
    asOf: string
    capturedAt: string
}

export type SyncRun = {
    id: string
    startedAt: string
    finishedAt: string
    snapshotsWritten: number
    changesRecorded: number
    skipped: number
}

export type FollowingStore = {
    countUsers(): Promise<number>
    insertUser(user: User): Promise<User>
    getUser(id: string): Promise<User | null>
    getUserBySlug(slug: string): Promise<User | null>
    getUserBySub(sub: string): Promise<User | null>
    getUserByEmail(email: string): Promise<User | null>
    getUsersByIds(ids: string[]): Promise<User[]>
    createSession(userId: string, expiresAt: string): Promise<string>
    getSession(id: string): Promise<Session | null>
    deleteSession(id: string): Promise<void>
    saveAttempt(attempt: OAuthAttempt): Promise<void>
    consumeAttempt(state: string, now: Date): Promise<OAuthAttempt | null>
    saveGrant(grant: Grant): Promise<void>
    getGrant(userId: string): Promise<Grant | null>
    clearGrant(userId: string): Promise<void>
    upsertConnection(connection: Connection): Promise<void>
    listConnections(userId: string): Promise<Connection[]>
    listConnectedUsers(): Promise<User[]>
    saveConsent(consent: Consent): Promise<Consent>
    updateDisplayName(userId: string, displayName: string): Promise<User | null>
    deleteBrokerageData(userId: string): Promise<void>
    getConsent(userId: string, kind: ConsentKind, version: string): Promise<Consent | null>
    listLeaderConsented(version: string): Promise<User[]>
    upsertSnapshot(snapshot: SnapshotWrite): Promise<{ id: string; capturedAt: string }>
    listSnapshotsForSync(userId: string): Promise<StoredSnapshot[]>
    listPublishedSnapshots(userId: string, now: Date): Promise<StoredSnapshot[]>
    insertChange(change: ChangeWrite): Promise<boolean>
    listPublishedChanges(leaderIds: string[], now: Date): Promise<StoredChange[]>
    follow(followerId: string, leaderId: string, at: string): Promise<"ok" | "self" | "missing" | "exists">
    unfollow(followerId: string, leaderId: string): Promise<void>
    isFollowing(followerId: string, leaderId: string): Promise<boolean>
    getFollow(followerId: string, leaderId: string): Promise<{ createdAt: string } | null>
    listFollowing(followerId: string): Promise<{ leaderId: string; createdAt: string }[]>
    recordSyncRun(run: SyncRun): Promise<void>
}

export class FollowingStorageError extends Error {
    constructor(message: string) {
        super(message)
        this.name = "FollowingStorageError"
    }
}
