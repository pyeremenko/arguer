import { randomBytes } from "node:crypto";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { discussions, savedPersonas, shares, users, versions, type Persona } from "../../db/schema";
import type { Db } from "../../db/types";
import { hasAccess } from "../users";
import { isUuid, readView } from "./store";

// Saved personas and share links (Phase 4). Their tables come with migration 0002.

let migrated = false;
/** A deploy can come before the migration. Until then the site works without these features. */
export async function hasExtras(db: Db) {
  if (migrated) return true;
  const [row] = await db
    .select({ ready: sql<boolean>`to_regclass('user_limits') is not null` }).from(sql`(select 1) as one`);
  return (migrated = row.ready);
}

export const maxSavedPersonas = 100;
export type SavedPersona = { id: string; persona: Persona };

export async function listPersonas(db: Db, userId: string): Promise<SavedPersona[]> {
  if (!(await hasExtras(db))) return [];
  return db
    .select({ id: savedPersonas.id, persona: savedPersonas.persona })
    .from(savedPersonas).where(eq(savedPersonas.ownerId, userId)).orderBy(asc(savedPersonas.key));
}

/** The same name replaces the older persona. False: the list is full. */
export async function savePersona(db: Db, userId: string, persona: Persona) {
  const key = persona.name.toLowerCase();
  return db.transaction(async (tx) => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("no key update");
    const [{ others }] = await tx
      .select({ others: count() }).from(savedPersonas)
      .where(and(eq(savedPersonas.ownerId, userId), sql`${savedPersonas.key} <> ${key}`));
    if (others >= maxSavedPersonas) return false;
    await tx
      .insert(savedPersonas).values({ ownerId: userId, key, persona })
      .onConflictDoUpdate({ target: [savedPersonas.ownerId, savedPersonas.key], set: { persona } });
    return true;
  });
}

export async function deletePersona(db: Db, userId: string, id: string) {
  if (!isUuid(id)) return;
  await db.delete(savedPersonas).where(and(eq(savedPersonas.id, id), eq(savedPersonas.ownerId, userId)));
}

const ownVersion = (db: Db, userId: string, versionId: string) =>
  db
    .select({ id: versions.id }).from(versions)
    .innerJoin(discussions, eq(discussions.id, versions.discussionId))
    .where(and(eq(versions.id, versionId), eq(discussions.ownerId, userId)));

/** The secret part of the link, or null when the version is private. */
export async function getShare(db: Db, userId: string, versionId: string) {
  if (!isUuid(versionId) || !(await hasExtras(db)) || !(await ownVersion(db, userId, versionId)).length) return null;
  const [share] = await db.select({ token: shares.token }).from(shares).where(eq(shares.versionId, versionId));
  return share?.token ?? null;
}

/** A link that was turned off never works again: the next one has another secret. */
export async function setSharing(db: Db, userId: string, versionId: string, on: boolean) {
  if (!isUuid(versionId) || !(await ownVersion(db, userId, versionId)).length) return null;
  if (on) await db.insert(shares).values({ versionId, token: randomBytes(24).toString("base64url") }).onConflictDoNothing();
  else await db.delete(shares).where(eq(shares.versionId, versionId));
  return getShare(db, userId, versionId);
}

/** For everybody with the link. The page must not show costs or original texts. */
export async function getSharedView(db: Db, token: string) {
  if (!/^[\w-]{32}$/.test(token) || !(await hasExtras(db))) return null;
  const [share] = await db
    .select({ versionId: shares.versionId, id: users.id, email: users.email }).from(shares)
    .innerJoin(versions, eq(versions.id, shares.versionId))
    .innerJoin(discussions, eq(discussions.id, versions.discussionId))
    .innerJoin(users, eq(users.id, discussions.ownerId))
    .where(eq(shares.token, token));
  // The links of a removed user stop together with the access.
  if (!share || !(await hasAccess(db, share))) return null;
  return readView(db, eq(versions.id, share.versionId));
}
