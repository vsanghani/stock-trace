import { boolean, date, numeric, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core"

export const followingUsers = pgTable("following_users", {
    id: text("id").primaryKey(),
    snaptradeSub: text("snaptrade_sub").notNull().unique(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull(),
    displayName: text("display_name").notNull(),
    slug: text("slug").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull(),
})

export const followingSessions = pgTable("following_sessions", {
    id: text("id").primaryKey(),
    userId: text("user_id")
        .notNull()
        .references(() => followingUsers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
})

export const followingOauthAttempts = pgTable("following_oauth_attempts", {
    state: text("state").primaryKey(),
    codeVerifier: text("code_verifier").notNull(),
    nonce: text("nonce").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    termsVersion: text("terms_version").notNull(),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true, mode: "date" }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true, mode: "date" }),
})

export const followingGrants = pgTable("following_grants", {
    userId: text("user_id")
        .primaryKey()
        .references(() => followingUsers.id, { onDelete: "cascade" }),
    accessToken: text("access_token").notNull(),
    refreshToken: text("refresh_token").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }),
    scope: text("scope").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull(),
})

export const followingConnections = pgTable(
    "following_connections",
    {
        id: text("id").primaryKey(),
        userId: text("user_id")
            .notNull()
            .references(() => followingUsers.id, { onDelete: "cascade" }),
        brokerName: text("broker_name").notNull(),
        authorizationId: text("authorization_id").notNull(),
        accessMode: text("access_mode").notNull().default("read"),
        status: text("status").notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull(),
    },
    (table) => [uniqueIndex("following_connections_user_auth").on(table.userId, table.authorizationId)]
)

export const followingConsents = pgTable(
    "following_consents",
    {
        id: text("id").primaryKey(),
        userId: text("user_id")
            .notNull()
            .references(() => followingUsers.id, { onDelete: "cascade" }),
        kind: text("kind").notNull(),
        version: text("version").notNull(),
        textHash: text("text_hash").notNull(),
        acceptedAt: timestamp("accepted_at", { withTimezone: true, mode: "date" }).notNull(),
    },
    (table) => [uniqueIndex("following_consents_user_kind_version").on(table.userId, table.kind, table.version)]
)

export const followingSnapshots = pgTable(
    "following_snapshots",
    {
        id: text("id").primaryKey(),
        userId: text("user_id")
            .notNull()
            .references(() => followingUsers.id, { onDelete: "cascade" }),
        asOf: date("as_of", { mode: "string" }).notNull(),
        capturedAt: timestamp("captured_at", { withTimezone: true, mode: "date" }).notNull(),
    },
    (table) => [uniqueIndex("following_snapshots_user_as_of").on(table.userId, table.asOf)]
)

export const followingPositions = pgTable(
    "following_positions",
    {
        snapshotId: text("snapshot_id")
            .notNull()
            .references(() => followingSnapshots.id, { onDelete: "cascade" }),
        symbol: text("symbol").notNull(),
        quantity: numeric("quantity", { precision: 20, scale: 6 }).notNull(),
        unitPrice: numeric("unit_price", { precision: 20, scale: 6 }),
        currency: text("currency").notNull(),
        included: boolean("included").notNull(),
        withholdReason: text("withhold_reason"),
    },
    (table) => [primaryKey({ columns: [table.snapshotId, table.symbol] })]
)

export const followingChanges = pgTable(
    "following_changes",
    {
        id: text("id").primaryKey(),
        leaderId: text("leader_id")
            .notNull()
            .references(() => followingUsers.id, { onDelete: "cascade" }),
        symbol: text("symbol").notNull(),
        kind: text("kind").notNull(),
        weightPct: numeric("weight_pct", { precision: 8, scale: 2 }).notNull(),
        asOf: date("as_of", { mode: "string" }).notNull(),
        capturedAt: timestamp("captured_at", { withTimezone: true, mode: "date" }).notNull(),
    },
    (table) => [uniqueIndex("following_changes_event").on(table.leaderId, table.symbol, table.kind, table.asOf)]
)

export const followingFollows = pgTable(
    "following_follows",
    {
        followerId: text("follower_id")
            .notNull()
            .references(() => followingUsers.id, { onDelete: "cascade" }),
        leaderId: text("leader_id")
            .notNull()
            .references(() => followingUsers.id, { onDelete: "cascade" }),
        createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull(),
    },
    (table) => [primaryKey({ columns: [table.followerId, table.leaderId] })]
)

export const followingSyncRuns = pgTable("following_sync_runs", {
    id: text("id").primaryKey(),
    startedAt: timestamp("started_at", { withTimezone: true, mode: "date" }).notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true, mode: "date" }).notNull(),
    snapshotsWritten: numeric("snapshots_written", { precision: 8, scale: 0 }).notNull(),
    changesRecorded: numeric("changes_recorded", { precision: 8, scale: 0 }).notNull(),
    skipped: numeric("skipped", { precision: 8, scale: 0 }).notNull(),
})
