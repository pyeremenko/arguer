import { sql } from "drizzle-orm";
import {
  boolean, check, index, integer, jsonb, numeric, pgEnum, pgTable, text, timestamp, unique, uuid,
} from "drizzle-orm/pg-core";

export type Persona = {
  name: string;
  role: string;
  pointOfView: string;
  model: string;
  webSearch: boolean;
};
export type Source = { url: string; title: string };

export const versionStatus = pgEnum("version_status", ["ready", "running", "paused", "ended"]);
export const author = pgEnum("author", ["persona_a", "persona_b", "user"]);
export const replicaStatus = pgEnum("replica_status", ["streaming", "complete", "failed"]);
export const assessmentKind = pgEnum("assessment_kind", ["check", "outcome", "claims"]);
export const callPurpose = pgEnum("call_purpose", ["opening", "replica", "check", "outcome", "claims", "suggest"]);

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const usd = (name: string) => numeric(name, { precision: 12, scale: 6, mode: "number" });

export const users = pgTable("users", {
  id: id(),
  /** Always lower case. */
  email: text("email").notNull().unique(),
  name: text("name"),
  /** May use the site. The admin sets it on "Users and costs". The admin always has access, also without it. */
  hasAccess: boolean("has_access").notNull().default(false),
  createdAt: createdAt(),
});

export const discussions = pgTable(
  "discussions",
  {
    id: id(),
    ownerId: uuid("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("discussions_owner_idx").on(t.ownerId, t.createdAt)],
);

export const versions = pgTable(
  "versions",
  {
    id: id(),
    discussionId: uuid("discussion_id")
      .notNull()
      .references(() => discussions.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    // The inputs. They never change after the start, except the cost limit.
    topic: text("topic").notNull(),
    language: text("language").notNull(),
    personas: jsonb("personas").$type<[Persona, Persona]>().notNull(),
    maxWords: integer("max_words").notNull(),
    pauseAfter: integer("pause_after").notNull(),
    costLimitUsd: usd("cost_limit_usd").notNull(),
    // The state.
    status: versionStatus("status").notNull().default("ready"),
    statusReason: text("status_reason"),
    firstSpeaker: author("first_speaker"),
    openingAngle: text("opening_angle"),
    openingReason: text("opening_reason"),
    /** Replicas until the next pause. */
    replicasLeft: integer("replicas_left").notNull().default(0),
    /** The running model call: the id of its row in llm_calls. Only its owner may write. */
    leaseId: uuid("lease_id"),
    leaseUntil: timestamp("lease_until", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("versions_number_unique").on(t.discussionId, t.number),
    check("versions_number_positive", sql`${t.number} > 0`),
    check("versions_two_personas", sql`jsonb_array_length(${t.personas}) = 2`),
    check("versions_max_words_positive", sql`${t.maxWords} > 0`),
    check("versions_pause_after_positive", sql`${t.pauseAfter} > 0`),
    check("versions_cost_limit_positive", sql`${t.costLimitUsd} > 0`),
    check("versions_first_speaker_persona", sql`${t.firstSpeaker} <> 'user'`),
  ],
);

export const replicas = pgTable(
  "replicas",
  {
    id: id(),
    versionId: uuid("version_id")
      .notNull()
      .references(() => versions.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    author: author("author").notNull(),
    text: text("text").notNull().default(""),
    /** Set only when the user has edited the replica. */
    originalText: text("original_text"),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    sources: jsonb("sources").$type<Source[]>().notNull().default([]),
    model: text("model"),
    status: replicaStatus("status").notNull().default("complete"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("replicas_number_unique").on(t.versionId, t.number),
    check("replicas_number_positive", sql`${t.number} > 0`),
  ],
);

export const assessments = pgTable(
  "assessments",
  {
    id: id(),
    versionId: uuid("version_id")
      .notNull()
      .references(() => versions.id, { onDelete: "cascade" }),
    kind: assessmentKind("kind").notNull(),
    /** Number of the last replica the model read. */
    lastReplicaNumber: integer("last_replica_number").notNull(),
    result: jsonb("result").notNull(),
    model: text("model").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("assessments_version_idx").on(t.versionId, t.createdAt)],
);

/** Personas that a user keeps for the next debates. */
export const savedPersonas = pgTable(
  "saved_personas",
  {
    id: id(),
    ownerId: uuid("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    persona: jsonb("persona").$type<Persona>().notNull(),
    /** The name in lower case: saving the same name again replaces the persona. */
    key: text("key").notNull(),
    createdAt: createdAt(),
  },
  (t) => [unique("saved_personas_key_unique").on(t.ownerId, t.key)],
);

/** A version with a row here can be read by everybody who has the link. */
export const shares = pgTable("shares", {
  versionId: uuid("version_id").primaryKey().references(() => versions.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  createdAt: createdAt(),
});

/** Not used any more: the balance in points replaced the limits for a month. The table stays, so no data is lost. */
export const userLimits = pgTable(
  "user_limits",
  {
    userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    monthlyUsd: usd("monthly_usd").notNull(),
  },
  (t) => [check("user_limits_not_negative", sql`${t.monthlyUsd} >= 0`)],
);

/** Points that the admin added to a user or took away, in dollars. The start credit has no row. */
export const pointGrants = pgTable(
  "point_grants",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    usd: usd("usd").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("point_grants_user_idx").on(t.userId)],
);

/** Every paid call. Rows outlive the discussion, so the spending total stays right. */
export const llmCalls = pgTable(
  "llm_calls",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    versionId: uuid("version_id").references(() => versions.id, { onDelete: "set null" }),
    replicaId: uuid("replica_id").references(() => replicas.id, { onDelete: "set null" }),
    purpose: callPurpose("purpose").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    searches: integer("searches").notNull().default(0),
    costUsd: usd("cost_usd").notNull(),
    /** True when the real cost is unknown and costUsd is the highest possible cost. */
    costIsEstimate: boolean("cost_is_estimate").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index("llm_calls_version_idx").on(t.versionId),
    index("llm_calls_replica_idx").on(t.replicaId),
    index("llm_calls_user_idx").on(t.userId, t.createdAt),
    check("llm_calls_cost_not_negative", sql`${t.costUsd} >= 0`),
  ],
);
