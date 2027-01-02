import { and, eq, gte, sql } from "drizzle-orm";
import { llmCalls, pointGrants } from "../../db/schema";
import type { Db } from "../../db/types";
import { isUuid } from "./store";

/** Everybody starts with 999 points. */
export const startCreditUsd = 9.99;
/** The day the points came. Older costs do not count, so everybody had the full balance then. */
export const balanceStart = new Date("2027-01-02T14:30:00Z");
/** The most the admin can add or take in one step: 100,000 points. */
export const maxGrantUsd = 1000;

let migrated = false;
/** A deploy can come before migration 0003. Until then everybody has the start credit only. */
export async function hasGrants(db: Db) {
  if (migrated) return true;
  const [row] = await db
    .select({ ready: sql<boolean>`to_regclass('point_grants') is not null` }).from(sql`(select 1) as one`);
  return (migrated = row.ready);
}

/** What the person got so far: the start credit and everything that the admin added. */
export async function getCreditUsd(db: Db, userId: string) {
  if (!(await hasGrants(db))) return startCreditUsd;
  const [{ usd }] = await db
    .select({ usd: sql`coalesce(sum(${pointGrants.usd}), 0)`.mapWith(Number) })
    .from(pointGrants).where(eq(pointGrants.userId, userId));
  return startCreditUsd + usd;
}

/** What the credit has paid for. A running call counts with its highest cost. */
export async function getSpentUsd(db: Db, userId: string) {
  const [{ usd }] = await db
    .select({ usd: sql`coalesce(sum(${llmCalls.costUsd}), 0)`.mapWith(Number) })
    .from(llmCalls).where(and(eq(llmCalls.userId, userId), gte(llmCalls.createdAt, balanceStart)));
  return usd;
}

export async function getBalanceUsd(db: Db, userId: string) {
  const [credit, spent] = await Promise.all([getCreditUsd(db, userId), getSpentUsd(db, userId)]);
  return credit - spent;
}

/** The balance of every user who has spent or got something. All others have the start credit. */
export async function listBalancesUsd(db: Db) {
  const [spent, grants] = await Promise.all([
    db.select({ userId: llmCalls.userId, usd: sql`sum(${llmCalls.costUsd})`.mapWith(Number) })
      .from(llmCalls).where(gte(llmCalls.createdAt, balanceStart)).groupBy(llmCalls.userId),
    hasGrants(db).then((ready) => ready
      ? db.select({ userId: pointGrants.userId, usd: sql`sum(${pointGrants.usd})`.mapWith(Number) })
        .from(pointGrants).groupBy(pointGrants.userId)
      : []),
  ]);
  const balances = new Map<string, number>();
  const add = (userId: string, usd: number) => balances.set(userId, (balances.get(userId) ?? startCreditUsd) + usd);
  for (const { userId, usd } of spent) add(userId, -usd);
  for (const { userId, usd } of grants) add(userId, usd);
  return balances;
}

/** A negative amount takes points away. The caller must be the admin. */
export async function addCredit(db: Db, userId: string, usd: number) {
  if (!isUuid(userId) || !usd || !(Math.abs(usd) <= maxGrantUsd)) return;
  await db.insert(pointGrants).values({ userId, usd });
}
