CREATE TABLE "following_users" (
  "id" text PRIMARY KEY NOT NULL,
  "snaptrade_sub" text NOT NULL,
  "email" text NOT NULL,
  "email_verified" boolean NOT NULL,
  "display_name" text NOT NULL,
  "slug" text NOT NULL,
  "created_at" timestamptz NOT NULL,
  CONSTRAINT "following_users_snaptrade_sub_unique" UNIQUE("snaptrade_sub"),
  CONSTRAINT "following_users_email_unique" UNIQUE("email"),
  CONSTRAINT "following_users_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "following_sessions" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL,
  "expires_at" timestamptz NOT NULL,
  CONSTRAINT "following_sessions_user_id_following_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "following_users"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE "following_oauth_attempts" (
  "state" text PRIMARY KEY NOT NULL,
  "code_verifier" text NOT NULL,
  "nonce" text NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "terms_version" text NOT NULL,
  "terms_accepted_at" timestamptz NOT NULL,
  "consumed_at" timestamptz
);
--> statement-breakpoint
CREATE TABLE "following_grants" (
  "user_id" text PRIMARY KEY NOT NULL,
  "access_token" text NOT NULL,
  "refresh_token" text NOT NULL,
  "expires_at" timestamptz,
  "scope" text NOT NULL,
  "updated_at" timestamptz NOT NULL,
  CONSTRAINT "following_grants_user_id_following_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "following_users"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE "following_connections" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL,
  "broker_name" text NOT NULL,
  "authorization_id" text NOT NULL,
  "access_mode" text DEFAULT 'read' NOT NULL,
  "status" text NOT NULL,
  "updated_at" timestamptz NOT NULL,
  CONSTRAINT "following_connections_user_id_following_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "following_users"("id") ON DELETE cascade,
  CONSTRAINT "following_connections_access_mode_read" CHECK ("access_mode" = 'read')
);
--> statement-breakpoint
CREATE UNIQUE INDEX "following_connections_user_auth" ON "following_connections" ("user_id","authorization_id");
--> statement-breakpoint
CREATE TABLE "following_consents" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL,
  "kind" text NOT NULL,
  "version" text NOT NULL,
  "text_hash" text NOT NULL,
  "accepted_at" timestamptz NOT NULL,
  CONSTRAINT "following_consents_user_id_following_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "following_users"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX "following_consents_user_kind_version" ON "following_consents" ("user_id","kind","version");
--> statement-breakpoint
CREATE TABLE "following_snapshots" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL,
  "as_of" date NOT NULL,
  "captured_at" timestamptz NOT NULL,
  CONSTRAINT "following_snapshots_user_id_following_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "following_users"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX "following_snapshots_user_as_of" ON "following_snapshots" ("user_id","as_of");
--> statement-breakpoint
CREATE TABLE "following_positions" (
  "snapshot_id" text NOT NULL,
  "symbol" text NOT NULL,
  "quantity" numeric(20, 6) NOT NULL,
  "unit_price" numeric(20, 6),
  "currency" text NOT NULL,
  "included" boolean NOT NULL,
  "withhold_reason" text,
  CONSTRAINT "following_positions_snapshot_id_symbol_pk" PRIMARY KEY("snapshot_id","symbol"),
  CONSTRAINT "following_positions_snapshot_id_following_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "following_snapshots"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE "following_changes" (
  "id" text PRIMARY KEY NOT NULL,
  "leader_id" text NOT NULL,
  "symbol" text NOT NULL,
  "kind" text NOT NULL,
  "weight_pct" numeric(8, 2) NOT NULL,
  "as_of" date NOT NULL,
  "captured_at" timestamptz NOT NULL,
  CONSTRAINT "following_changes_leader_id_following_users_id_fk" FOREIGN KEY ("leader_id") REFERENCES "following_users"("id") ON DELETE cascade,
  CONSTRAINT "following_changes_kind" CHECK ("kind" IN ('open', 'close'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "following_changes_event" ON "following_changes" ("leader_id","symbol","kind","as_of");
--> statement-breakpoint
CREATE TABLE "following_follows" (
  "follower_id" text NOT NULL,
  "leader_id" text NOT NULL,
  "created_at" timestamptz NOT NULL,
  CONSTRAINT "following_follows_follower_id_leader_id_pk" PRIMARY KEY("follower_id","leader_id"),
  CONSTRAINT "following_follows_follower_id_following_users_id_fk" FOREIGN KEY ("follower_id") REFERENCES "following_users"("id") ON DELETE cascade,
  CONSTRAINT "following_follows_leader_id_following_users_id_fk" FOREIGN KEY ("leader_id") REFERENCES "following_users"("id") ON DELETE cascade,
  CONSTRAINT "following_follows_not_self" CHECK ("follower_id" <> "leader_id")
);
--> statement-breakpoint
CREATE TABLE "following_sync_runs" (
  "id" text PRIMARY KEY NOT NULL,
  "started_at" timestamptz NOT NULL,
  "finished_at" timestamptz NOT NULL,
  "snapshots_written" numeric(8, 0) NOT NULL,
  "changes_recorded" numeric(8, 0) NOT NULL,
  "skipped" numeric(8, 0) NOT NULL
);
