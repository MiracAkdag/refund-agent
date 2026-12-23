import { MongoClient, type Db } from "mongodb";
import { createClient, type RedisClientType } from "redis";
import { orders, rules } from "./seed.ts";
import type { MerchantRules, Order, Ticket } from "./types.ts";

let mongo: MongoClient | undefined;
let cache: RedisClientType | undefined;

export async function db(): Promise<Db> {
  if (!mongo) {
    mongo = new MongoClient(process.env.MONGO_URL ?? "mongodb://127.0.0.1:27027");
    await mongo.connect();
  }
  return mongo.db(process.env.MONGO_DB ?? "refund_agent");
}

export async function redis(): Promise<RedisClientType> {
  if (!cache) {
    cache = createClient({ url: process.env.REDIS_URL ?? "redis://127.0.0.1:6390" });
    await cache.connect();
  }
  return cache;
}

export const ordersCol = async () => (await db()).collection<Order>("orders");
export const ticketsCol = async () => (await db()).collection<Ticket>("tickets");
export const merchantRules = async (): Promise<MerchantRules> => rules;

export async function reset(): Promise<void> {
  await (await db()).dropDatabase();
  await (await ordersCol()).insertMany(orders.map((o) => ({ ...o })));
}

/** Puts the demo orders back without touching tickets. */
export async function restoreOrders(): Promise<void> {
  await (await ordersCol()).bulkWrite(orders.map((o) => ({ replaceOne: { filter: { number: o.number }, replacement: { ...o }, upsert: true } })));
}

export async function seedIfEmpty(): Promise<void> {
  const col = await ordersCol();
  if ((await col.estimatedDocumentCount()) === 0) await col.insertMany(orders.map((o) => ({ ...o })));
}

export async function close(): Promise<void> {
  await mongo?.close();
  await cache?.close();
  mongo = undefined;
  cache = undefined;
}
