import { randomUUID } from "node:crypto"

import { and, eq, inArray, isNull, lte } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { getDb } from "@/db/client"
import * as schema from "@/db/schema"
import { PUBLISH_DELAY_MS } from "@/lib/following/config"
import { STRINGS } from "@/lib/following/copy"
import type { StoredChange, StoredPosition, StoredSnapshot } from "@/lib/following/publish"
import { openToken, sealToken } from "@/lib/following/token-crypto"
import { FollowingStorageError, type ChangeWrite, type Connection, type Consent, type FollowingStore, type Grant, type OAuthAttempt, type Session, type SnapshotWrite, type SyncRun, type User } from "@/lib/following/types"

function iso(value: Date | null): string | null {
    return value ? value.toISOString() : null
}

function num(value: string | null): number | null {
    if (value == null) return null
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
}

function dbError(error: unknown): FollowingStorageError {
    const code = typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : ""
    console.error(`[plutox] following database error ${code || "unknown"}`)
    if (code === "42P01") return new FollowingStorageError(STRINGS.tablesMissing)
    if (code === "28P01" || code === "28000") return new FollowingStorageError(STRINGS.storageMissing)
    return new FollowingStorageError(STRINGS.storageMissing)
}

function mapUser(row: typeof schema.followingUsers.$inferSelect): User {
    return {
        id: row.id,
        snaptradeSub: row.snaptradeSub,
        email: row.email,
        emailVerified: row.emailVerified,
        displayName: row.displayName,
        slug: row.slug,
        createdAt: row.createdAt.toISOString(),
    }
}

export class NeonFollowingStore implements FollowingStore {
    constructor(private readonly db: NodePgDatabase<typeof schema> = getDb()) {}

    private async run<T>(fn: () => Promise<T>): Promise<T> {
        try {
            return await fn()
        } catch (error) {
            if (error instanceof FollowingStorageError) throw error
            throw dbError(error)
        }
    }

    async countUsers(): Promise<number> {
        return this.run(async () => {
            const rows = await this.db.select({ id: schema.followingUsers.id }).from(schema.followingUsers)
            return rows.length
        })
    }

    async insertUser(user: User): Promise<User> {
        return this.run(async () => {
            await this.db.insert(schema.followingUsers).values({
                id: user.id,
                snaptradeSub: user.snaptradeSub,
                email: user.email,
                emailVerified: user.emailVerified,
                displayName: user.displayName,
                slug: user.slug,
                createdAt: new Date(user.createdAt),
            })
            return user
        })
    }

    async getUser(id: string): Promise<User | null> {
        return this.run(async () => {
            const rows = await this.db.select().from(schema.followingUsers).where(eq(schema.followingUsers.id, id)).limit(1)
            return rows[0] ? mapUser(rows[0]) : null
        })
    }

    async getUserBySlug(slug: string): Promise<User | null> {
        return this.run(async () => {
            const rows = await this.db.select().from(schema.followingUsers).where(eq(schema.followingUsers.slug, slug)).limit(1)
            return rows[0] ? mapUser(rows[0]) : null
        })
    }

    async getUserBySub(sub: string): Promise<User | null> {
        return this.run(async () => {
            const rows = await this.db
                .select()
                .from(schema.followingUsers)
                .where(eq(schema.followingUsers.snaptradeSub, sub))
                .limit(1)
            return rows[0] ? mapUser(rows[0]) : null
        })
    }

    async getUserByEmail(email: string): Promise<User | null> {
        return this.run(async () => {
            const rows = await this.db.select().from(schema.followingUsers).where(eq(schema.followingUsers.email, email)).limit(1)
            return rows[0] ? mapUser(rows[0]) : null
        })
    }

    async getUsersByIds(ids: string[]): Promise<User[]> {
        if (ids.length === 0) return []
        return this.run(async () => {
            const rows = await this.db.select().from(schema.followingUsers).where(inArray(schema.followingUsers.id, ids))
            return rows.map(mapUser)
        })
    }

    async createSession(userId: string, expiresAt: string): Promise<string> {
        const id = randomUUID()
        await this.run(async () => {
            await this.db.insert(schema.followingSessions).values({ id, userId, expiresAt: new Date(expiresAt) })
        })
        return id
    }

    async getSession(id: string): Promise<Session | null> {
        return this.run(async () => {
            const rows = await this.db.select().from(schema.followingSessions).where(eq(schema.followingSessions.id, id)).limit(1)
            const row = rows[0]
            return row ? { id: row.id, userId: row.userId, expiresAt: row.expiresAt.toISOString() } : null
        })
    }

    async deleteSession(id: string): Promise<void> {
        await this.run(async () => {
            await this.db.delete(schema.followingSessions).where(eq(schema.followingSessions.id, id))
        })
    }

    async saveAttempt(attempt: OAuthAttempt): Promise<void> {
        await this.run(async () => {
            await this.db.insert(schema.followingOauthAttempts).values({
                state: attempt.state,
                codeVerifier: attempt.codeVerifier,
                nonce: attempt.nonce,
                expiresAt: new Date(attempt.expiresAt),
                termsVersion: attempt.termsVersion,
                termsAcceptedAt: new Date(attempt.termsAcceptedAt),
            })
        })
    }

    async consumeAttempt(state: string, now: Date): Promise<OAuthAttempt | null> {
        return this.run(async () => {
            const rows = await this.db
                .select()
                .from(schema.followingOauthAttempts)
                .where(eq(schema.followingOauthAttempts.state, state))
                .limit(1)
            const row = rows[0]
            if (!row || row.consumedAt || row.expiresAt.getTime() <= now.getTime()) return null
            await this.db
                .update(schema.followingOauthAttempts)
                .set({ consumedAt: now })
                .where(and(eq(schema.followingOauthAttempts.state, state), isNull(schema.followingOauthAttempts.consumedAt)))
            return {
                state: row.state,
                codeVerifier: row.codeVerifier,
                nonce: row.nonce,
                expiresAt: row.expiresAt.toISOString(),
                termsVersion: row.termsVersion,
                termsAcceptedAt: row.termsAcceptedAt.toISOString(),
            }
        })
    }

    async saveGrant(grant: Grant): Promise<void> {
        const accessToken = sealToken(grant.accessToken)
        const refreshToken = sealToken(grant.refreshToken)
        await this.run(async () => {
            await this.db
                .insert(schema.followingGrants)
                .values({
                    userId: grant.userId,
                    accessToken,
                    refreshToken,
                    expiresAt: grant.expiresAt ? new Date(grant.expiresAt) : null,
                    scope: grant.scope,
                    updatedAt: new Date(grant.updatedAt),
                })
                .onConflictDoUpdate({
                    target: schema.followingGrants.userId,
                    set: {
                        accessToken,
                        refreshToken,
                        expiresAt: grant.expiresAt ? new Date(grant.expiresAt) : null,
                        scope: grant.scope,
                        updatedAt: new Date(grant.updatedAt),
                    },
                })
        })
    }

    async getGrant(userId: string): Promise<Grant | null> {
        return this.run(async () => {
            const rows = await this.db.select().from(schema.followingGrants).where(eq(schema.followingGrants.userId, userId)).limit(1)
            const row = rows[0]
            if (!row) return null
            return {
                userId: row.userId,
                accessToken: openToken(row.accessToken),
                refreshToken: openToken(row.refreshToken),
                expiresAt: iso(row.expiresAt),
                scope: row.scope,
                updatedAt: row.updatedAt.toISOString(),
            }
        })
    }

    async clearGrant(userId: string): Promise<void> {
        await this.run(async () => {
            await this.db.delete(schema.followingGrants).where(eq(schema.followingGrants.userId, userId))
        })
    }

    async upsertConnection(connection: Connection): Promise<void> {
        if (connection.accessMode !== "read") throw new FollowingStorageError("Broker links are read-only")
        await this.run(async () => {
            await this.db
                .insert(schema.followingConnections)
                .values({
                    id: connection.id,
                    userId: connection.userId,
                    brokerName: connection.brokerName,
                    authorizationId: connection.authorizationId,
                    accessMode: "read",
                    status: connection.status,
                    updatedAt: new Date(connection.updatedAt),
                })
                .onConflictDoUpdate({
                    target: [schema.followingConnections.userId, schema.followingConnections.authorizationId],
                    set: {
                        brokerName: connection.brokerName,
                        status: connection.status,
                        accessMode: "read",
                        updatedAt: new Date(connection.updatedAt),
                    },
                })
        })
    }

    async listConnections(userId: string): Promise<Connection[]> {
        return this.run(async () => {
            const rows = await this.db
                .select()
                .from(schema.followingConnections)
                .where(eq(schema.followingConnections.userId, userId))
            return rows.map((row) => ({
                id: row.id,
                userId: row.userId,
                brokerName: row.brokerName,
                authorizationId: row.authorizationId,
                accessMode: "read" as const,
                status: row.status as Connection["status"],
                updatedAt: row.updatedAt.toISOString(),
            }))
        })
    }

    async listConnectedUsers(): Promise<User[]> {
        return this.run(async () => {
            const rows = await this.db
                .select({ user: schema.followingUsers })
                .from(schema.followingConnections)
                .innerJoin(schema.followingUsers, eq(schema.followingUsers.id, schema.followingConnections.userId))
                .where(eq(schema.followingConnections.status, "connected"))
            const seen = new Set<string>()
            const users: User[] = []
            for (const row of rows) {
                if (seen.has(row.user.id)) continue
                seen.add(row.user.id)
                users.push(mapUser(row.user))
            }
            return users
        })
    }

    async saveConsent(consent: Consent): Promise<Consent> {
        return this.run(async () => {
            const existing = await this.getConsent(consent.userId, consent.kind, consent.version)
            if (existing && existing.textHash === consent.textHash) return existing
            if (existing) {
                await this.db
                    .update(schema.followingConsents)
                    .set({ textHash: consent.textHash, acceptedAt: new Date(consent.acceptedAt) })
                    .where(eq(schema.followingConsents.id, existing.id))
                return { ...existing, textHash: consent.textHash, acceptedAt: consent.acceptedAt }
            }
            await this.db.insert(schema.followingConsents).values({
                id: consent.id,
                userId: consent.userId,
                kind: consent.kind,
                version: consent.version,
                textHash: consent.textHash,
                acceptedAt: new Date(consent.acceptedAt),
            })
            return consent
        })
    }

    async getConsent(userId: string, kind: Consent["kind"], version: string): Promise<Consent | null> {
        return this.run(async () => {
            const rows = await this.db
                .select()
                .from(schema.followingConsents)
                .where(
                    and(
                        eq(schema.followingConsents.userId, userId),
                        eq(schema.followingConsents.kind, kind),
                        eq(schema.followingConsents.version, version)
                    )
                )
                .limit(1)
            const row = rows[0]
            if (!row) return null
            return {
                id: row.id,
                userId: row.userId,
                kind: row.kind as Consent["kind"],
                version: row.version,
                textHash: row.textHash,
                acceptedAt: row.acceptedAt.toISOString(),
            }
        })
    }

    async listLeaderConsented(version: string): Promise<User[]> {
        return this.run(async () => {
            const rows = await this.db
                .select({ user: schema.followingUsers })
                .from(schema.followingConsents)
                .innerJoin(schema.followingUsers, eq(schema.followingUsers.id, schema.followingConsents.userId))
                .where(and(eq(schema.followingConsents.kind, "leader"), eq(schema.followingConsents.version, version)))
            return rows.map((row) => mapUser(row.user))
        })
    }

    private async positionsFor(snapshotIds: string[]): Promise<Map<string, StoredPosition[]>> {
        const grouped = new Map<string, StoredPosition[]>()
        if (snapshotIds.length === 0) return grouped
        const rows = await this.db
            .select()
            .from(schema.followingPositions)
            .where(inArray(schema.followingPositions.snapshotId, snapshotIds))
        for (const row of rows) {
            const list = grouped.get(row.snapshotId) ?? []
            list.push({
                symbol: row.symbol,
                quantity: num(row.quantity) ?? 0,
                unitPrice: num(row.unitPrice),
                currency: row.currency,
                included: row.included,
                withholdReason: row.withholdReason,
            })
            grouped.set(row.snapshotId, list)
        }
        return grouped
    }

    private async writePositions(snapshotId: string, positions: StoredPosition[]): Promise<void> {
        await this.db.delete(schema.followingPositions).where(eq(schema.followingPositions.snapshotId, snapshotId))
        if (positions.length === 0) return
        await this.db.insert(schema.followingPositions).values(
            positions.map((position) => ({
                snapshotId,
                symbol: position.symbol,
                quantity: String(position.quantity),
                unitPrice: position.unitPrice == null ? null : String(position.unitPrice),
                currency: position.currency,
                included: position.included,
                withholdReason: position.withholdReason,
            }))
        )
    }

    async upsertSnapshot(snapshot: SnapshotWrite): Promise<{ id: string; capturedAt: string }> {
        return this.run(async () => {
            const existing = await this.db
                .select()
                .from(schema.followingSnapshots)
                .where(and(eq(schema.followingSnapshots.userId, snapshot.userId), eq(schema.followingSnapshots.asOf, snapshot.asOf)))
                .limit(1)
            if (existing[0]) {
                await this.writePositions(existing[0].id, snapshot.positions)
                return { id: existing[0].id, capturedAt: existing[0].capturedAt.toISOString() }
            }
            const id = randomUUID()
            await this.db.insert(schema.followingSnapshots).values({
                id,
                userId: snapshot.userId,
                asOf: snapshot.asOf,
                capturedAt: new Date(snapshot.capturedAt),
            })
            await this.writePositions(id, snapshot.positions)
            return { id, capturedAt: snapshot.capturedAt }
        })
    }

    private async snapshotsWhere(userId: string, capturedBefore: Date | null): Promise<StoredSnapshot[]> {
        const filters = [eq(schema.followingSnapshots.userId, userId)]
        if (capturedBefore) filters.push(lte(schema.followingSnapshots.capturedAt, capturedBefore))
        const rows = await this.db
            .select()
            .from(schema.followingSnapshots)
            .where(and(...filters))
        const positions = await this.positionsFor(rows.map((row) => row.id))
        return rows
            .map((row) => ({
                id: row.id,
                userId: row.userId,
                asOf: row.asOf,
                capturedAt: row.capturedAt.toISOString(),
                positions: positions.get(row.id) ?? [],
            }))
            .sort((a, b) => a.asOf.localeCompare(b.asOf))
    }

    async listSnapshotsForSync(userId: string): Promise<StoredSnapshot[]> {
        return this.run(() => this.snapshotsWhere(userId, null))
    }

    async listPublishedSnapshots(userId: string, now: Date): Promise<StoredSnapshot[]> {
        const cutoff = new Date(now.getTime() - PUBLISH_DELAY_MS)
        return this.run(() => this.snapshotsWhere(userId, cutoff))
    }

    async insertChange(change: ChangeWrite): Promise<boolean> {
        return this.run(async () => {
            const inserted = await this.db
                .insert(schema.followingChanges)
                .values({
                    id: randomUUID(),
                    leaderId: change.leaderId,
                    symbol: change.symbol,
                    kind: change.kind,
                    weightPct: change.weightPct.toFixed(2),
                    asOf: change.asOf,
                    capturedAt: new Date(change.capturedAt),
                })
                .onConflictDoNothing({
                    target: [
                        schema.followingChanges.leaderId,
                        schema.followingChanges.symbol,
                        schema.followingChanges.kind,
                        schema.followingChanges.asOf,
                    ],
                })
                .returning({ id: schema.followingChanges.id })
            return inserted.length > 0
        })
    }

    async listPublishedChanges(leaderIds: string[], now: Date): Promise<StoredChange[]> {
        if (leaderIds.length === 0) return []
        const cutoff = new Date(now.getTime() - PUBLISH_DELAY_MS)
        return this.run(async () => {
            const rows = await this.db
                .select()
                .from(schema.followingChanges)
                .where(and(inArray(schema.followingChanges.leaderId, leaderIds), lte(schema.followingChanges.capturedAt, cutoff)))
            return rows.map((row) => ({
                id: row.id,
                leaderId: row.leaderId,
                symbol: row.symbol,
                kind: row.kind as StoredChange["kind"],
                weightPct: num(row.weightPct) ?? 0,
                asOf: row.asOf,
                capturedAt: row.capturedAt.toISOString(),
            }))
        })
    }

    async follow(followerId: string, leaderId: string, at: string): Promise<"ok" | "self" | "missing" | "exists"> {
        if (followerId === leaderId) return "self"
        return this.run(async () => {
            const follower = await this.getUser(followerId)
            const leader = await this.getUser(leaderId)
            if (!follower || !leader) return "missing"
            const existing = await this.db
                .select()
                .from(schema.followingFollows)
                .where(and(eq(schema.followingFollows.followerId, followerId), eq(schema.followingFollows.leaderId, leaderId)))
                .limit(1)
            if (existing[0]) return "exists"
            await this.db.insert(schema.followingFollows).values({
                followerId,
                leaderId,
                createdAt: new Date(at),
            })
            return "ok"
        })
    }

    async unfollow(followerId: string, leaderId: string): Promise<void> {
        await this.run(async () => {
            await this.db
                .delete(schema.followingFollows)
                .where(and(eq(schema.followingFollows.followerId, followerId), eq(schema.followingFollows.leaderId, leaderId)))
        })
    }

    async isFollowing(followerId: string, leaderId: string): Promise<boolean> {
        const row = await this.getFollow(followerId, leaderId)
        return Boolean(row)
    }

    async getFollow(followerId: string, leaderId: string): Promise<{ createdAt: string } | null> {
        return this.run(async () => {
            const rows = await this.db
                .select()
                .from(schema.followingFollows)
                .where(and(eq(schema.followingFollows.followerId, followerId), eq(schema.followingFollows.leaderId, leaderId)))
                .limit(1)
            return rows[0] ? { createdAt: rows[0].createdAt.toISOString() } : null
        })
    }

    async listFollowing(followerId: string): Promise<{ leaderId: string; createdAt: string }[]> {
        return this.run(async () => {
            const rows = await this.db
                .select()
                .from(schema.followingFollows)
                .where(eq(schema.followingFollows.followerId, followerId))
            return rows.map((row) => ({ leaderId: row.leaderId, createdAt: row.createdAt.toISOString() }))
        })
    }

    async recordSyncRun(run: SyncRun): Promise<void> {
        await this.run(async () => {
            await this.db.insert(schema.followingSyncRuns).values({
                id: run.id,
                startedAt: new Date(run.startedAt),
                finishedAt: new Date(run.finishedAt),
                snapshotsWritten: String(run.snapshotsWritten),
                changesRecorded: String(run.changesRecorded),
                skipped: String(run.skipped),
            })
        })
    }

    async updateDisplayName(userId: string, displayName: string): Promise<User | null> {
        return this.run(async () => {
            const rows = await this.db
                .update(schema.followingUsers)
                .set({ displayName })
                .where(eq(schema.followingUsers.id, userId))
                .returning()
            return rows[0] ? mapUser(rows[0]) : null
        })
    }

    async deleteBrokerageData(userId: string): Promise<void> {
        await this.run(async () => {
            await this.db.delete(schema.followingGrants).where(eq(schema.followingGrants.userId, userId))
            await this.db.delete(schema.followingConnections).where(eq(schema.followingConnections.userId, userId))
            await this.db.delete(schema.followingSnapshots).where(eq(schema.followingSnapshots.userId, userId))
            await this.db.delete(schema.followingChanges).where(eq(schema.followingChanges.leaderId, userId))
            await this.db
                .delete(schema.followingFollows)
                .where(eq(schema.followingFollows.followerId, userId))
            await this.db.delete(schema.followingFollows).where(eq(schema.followingFollows.leaderId, userId))
            await this.db
                .delete(schema.followingConsents)
                .where(and(eq(schema.followingConsents.userId, userId), eq(schema.followingConsents.kind, "leader")))
        })
    }
}
