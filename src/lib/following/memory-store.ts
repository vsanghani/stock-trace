import { randomUUID } from "node:crypto"

import { isAtLeast24HoursOld } from "@/lib/following/publish"
import type { StoredChange, StoredSnapshot } from "@/lib/following/publish"
import type {
    ChangeWrite,
    Connection,
    Consent,
    FollowingStore,
    Grant,
    OAuthAttempt,
    Session,
    SnapshotWrite,
    SyncRun,
    User,
} from "@/lib/following/types"

type SnapshotRow = StoredSnapshot

export class MemoryFollowingStore implements FollowingStore {
    users = new Map<string, User>()
    sessions = new Map<string, Session>()
    attempts = new Map<string, OAuthAttempt & { consumed: boolean }>()
    grants = new Map<string, Grant>()
    connections = new Map<string, Connection>()
    consents = new Map<string, Consent>()
    snapshots = new Map<string, SnapshotRow>()
    changes = new Map<string, StoredChange>()
    follows = new Map<string, { followerId: string; leaderId: string; createdAt: string }>()
    runs: SyncRun[] = []

    async countUsers(): Promise<number> {
        return this.users.size
    }

    async insertUser(user: User): Promise<User> {
        if ([...this.users.values()].some((row) => row.email === user.email || row.snaptradeSub === user.snaptradeSub || row.slug === user.slug)) {
            throw new Error("User already exists")
        }
        this.users.set(user.id, user)
        return user
    }

    async getUser(id: string): Promise<User | null> {
        return this.users.get(id) ?? null
    }

    async getUserBySlug(slug: string): Promise<User | null> {
        return [...this.users.values()].find((user) => user.slug === slug) ?? null
    }

    async getUserBySub(sub: string): Promise<User | null> {
        return [...this.users.values()].find((user) => user.snaptradeSub === sub) ?? null
    }

    async getUserByEmail(email: string): Promise<User | null> {
        return [...this.users.values()].find((user) => user.email === email) ?? null
    }

    async getUsersByIds(ids: string[]): Promise<User[]> {
        return ids.map((id) => this.users.get(id)).filter((user): user is User => Boolean(user))
    }

    async createSession(userId: string, expiresAt: string): Promise<string> {
        const id = randomUUID()
        this.sessions.set(id, { id, userId, expiresAt })
        return id
    }

    async getSession(id: string): Promise<Session | null> {
        return this.sessions.get(id) ?? null
    }

    async deleteSession(id: string): Promise<void> {
        this.sessions.delete(id)
    }

    async saveAttempt(attempt: OAuthAttempt): Promise<void> {
        this.attempts.set(attempt.state, { ...attempt, consumed: false })
    }

    async consumeAttempt(state: string, now: Date): Promise<OAuthAttempt | null> {
        const attempt = this.attempts.get(state)
        if (!attempt || attempt.consumed) return null
        if (new Date(attempt.expiresAt).getTime() <= now.getTime()) return null
        attempt.consumed = true
        return attempt
    }

    async saveGrant(grant: Grant): Promise<void> {
        this.grants.set(grant.userId, grant)
    }

    async getGrant(userId: string): Promise<Grant | null> {
        return this.grants.get(userId) ?? null
    }

    async clearGrant(userId: string): Promise<void> {
        this.grants.delete(userId)
    }

    async upsertConnection(connection: Connection): Promise<void> {
        if (connection.accessMode !== "read") throw new Error("Broker links are read-only")
        const existing = [...this.connections.values()].find(
            (row) => row.userId === connection.userId && row.authorizationId === connection.authorizationId
        )
        if (existing) {
            this.connections.set(existing.id, { ...connection, id: existing.id })
            return
        }
        this.connections.set(connection.id, connection)
    }

    async listConnections(userId: string): Promise<Connection[]> {
        return [...this.connections.values()].filter((row) => row.userId === userId)
    }

    async listConnectedUsers(): Promise<User[]> {
        const ids = new Set(
            [...this.connections.values()].filter((row) => row.status === "connected").map((row) => row.userId)
        )
        return [...this.users.values()].filter((user) => ids.has(user.id))
    }

    async saveConsent(consent: Consent): Promise<Consent> {
        const existing = [...this.consents.values()].find(
            (row) => row.userId === consent.userId && row.kind === consent.kind && row.version === consent.version
        )
        if (existing && existing.textHash === consent.textHash) return existing
        if (existing) {
            existing.textHash = consent.textHash
            existing.acceptedAt = consent.acceptedAt
            return existing
        }
        this.consents.set(consent.id, consent)
        return consent
    }

    async getConsent(userId: string, kind: Consent["kind"], version: string): Promise<Consent | null> {
        return (
            [...this.consents.values()].find((row) => row.userId === userId && row.kind === kind && row.version === version) ??
            null
        )
    }

    async listLeaderConsented(version: string): Promise<User[]> {
        const ids = new Set(
            [...this.consents.values()].filter((row) => row.kind === "leader" && row.version === version).map((row) => row.userId)
        )
        return [...this.users.values()].filter((user) => ids.has(user.id))
    }

    async upsertSnapshot(snapshot: SnapshotWrite): Promise<{ id: string; capturedAt: string }> {
        const existing = [...this.snapshots.values()].find((row) => row.userId === snapshot.userId && row.asOf === snapshot.asOf)
        if (existing) {
            existing.positions = snapshot.positions
            return { id: existing.id, capturedAt: existing.capturedAt }
        }
        const id = randomUUID()
        this.snapshots.set(id, { id, ...snapshot })
        return { id, capturedAt: snapshot.capturedAt }
    }

    async listSnapshotsForSync(userId: string): Promise<StoredSnapshot[]> {
        return [...this.snapshots.values()]
            .filter((row) => row.userId === userId)
            .sort((a, b) => a.asOf.localeCompare(b.asOf))
    }

    async listPublishedSnapshots(userId: string, now: Date): Promise<StoredSnapshot[]> {
        return (await this.listSnapshotsForSync(userId)).filter((row) => isAtLeast24HoursOld(row.capturedAt, now))
    }

    async insertChange(change: ChangeWrite): Promise<boolean> {
        const duplicate = [...this.changes.values()].some(
            (row) =>
                row.leaderId === change.leaderId &&
                row.symbol === change.symbol &&
                row.kind === change.kind &&
                row.asOf === change.asOf
        )
        if (duplicate) return false
        const id = randomUUID()
        this.changes.set(id, { id, ...change })
        return true
    }

    async listPublishedChanges(leaderIds: string[], now: Date): Promise<StoredChange[]> {
        const ids = new Set(leaderIds)
        return [...this.changes.values()].filter(
            (row) => ids.has(row.leaderId) && isAtLeast24HoursOld(row.capturedAt, now)
        )
    }

    async follow(followerId: string, leaderId: string, at: string): Promise<"ok" | "self" | "missing" | "exists"> {
        if (followerId === leaderId) return "self"
        if (!this.users.has(followerId) || !this.users.has(leaderId)) return "missing"
        const key = `${followerId}:${leaderId}`
        if (this.follows.has(key)) return "exists"
        this.follows.set(key, { followerId, leaderId, createdAt: at })
        return "ok"
    }

    async unfollow(followerId: string, leaderId: string): Promise<void> {
        this.follows.delete(`${followerId}:${leaderId}`)
    }

    async isFollowing(followerId: string, leaderId: string): Promise<boolean> {
        return this.follows.has(`${followerId}:${leaderId}`)
    }

    async getFollow(followerId: string, leaderId: string): Promise<{ createdAt: string } | null> {
        const row = this.follows.get(`${followerId}:${leaderId}`)
        return row ? { createdAt: row.createdAt } : null
    }

    async listFollowing(followerId: string): Promise<{ leaderId: string; createdAt: string }[]> {
        return [...this.follows.values()]
            .filter((row) => row.followerId === followerId)
            .map((row) => ({ leaderId: row.leaderId, createdAt: row.createdAt }))
    }

    async recordSyncRun(run: SyncRun): Promise<void> {
        this.runs.push(run)
    }

    async updateDisplayName(userId: string, displayName: string): Promise<User | null> {
        const user = this.users.get(userId)
        if (!user) return null
        user.displayName = displayName
        return user
    }

    async deleteBrokerageData(userId: string): Promise<void> {
        this.grants.delete(userId)
        for (const [id, connection] of this.connections) {
            if (connection.userId === userId) this.connections.delete(id)
        }
        for (const [id, snapshot] of this.snapshots) {
            if (snapshot.userId === userId) this.snapshots.delete(id)
        }
        for (const [id, change] of this.changes) {
            if (change.leaderId === userId) this.changes.delete(id)
        }
        for (const [key, follow] of this.follows) {
            if (follow.followerId === userId || follow.leaderId === userId) this.follows.delete(key)
        }
        for (const [id, consent] of this.consents) {
            if (consent.userId === userId && consent.kind === "leader") this.consents.delete(id)
        }
    }
}

const globalStore = globalThis as unknown as { __plutoxFollowing?: MemoryFollowingStore }

export function getMemoryStore(): MemoryFollowingStore {
    if (!globalStore.__plutoxFollowing) globalStore.__plutoxFollowing = new MemoryFollowingStore()
    return globalStore.__plutoxFollowing
}

export function resetMemoryStoreForTests(): void {
    globalStore.__plutoxFollowing = new MemoryFollowingStore()
}
