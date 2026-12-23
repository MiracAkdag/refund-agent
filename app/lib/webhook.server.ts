import { createHmac, timingSafeEqual } from "node:crypto";
import type { Model } from "@openai/agents";
import { redis } from "./store.server.ts";
import { openTicket } from "./tickets.server.ts";

export const sign = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("base64");

/** Signed like a Shopify webhook. The same delivery id opens one ticket, however often it arrives. */
export async function handleWebhook(body: string, headers: Headers, model?: Model): Promise<Response> {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) return new Response("webhook secret not configured", { status: 503 });
  const given = Buffer.from(headers.get("x-shopify-hmac-sha256") ?? "");
  const wanted = Buffer.from(sign(body, secret));
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return new Response("bad signature", { status: 401 });
  const deliveryId = headers.get("x-shopify-webhook-id");
  if (!deliveryId) return new Response("missing delivery id", { status: 400 });
  let payload: { email?: unknown; message?: unknown };
  try {
    payload = JSON.parse(body);
  } catch {
    return new Response("bad json", { status: 400 });
  }
  if (typeof payload.email !== "string" || typeof payload.message !== "string") return new Response("email and message required", { status: 400 });
  const r = await redis();
  const key = `webhook:${deliveryId}`;
  if (!(await r.set(key, "1", { NX: true, EX: 86400 }))) return Response.json({ duplicate: true });
  // A failed run gives the delivery id back, so the sender's retry is not swallowed.
  try {
    const ticket = await openTicket(payload.email, payload.message, "v2", model);
    if (ticket.status !== "failed") return Response.json({ ticket: ticket._id, status: ticket.status });
  } catch (error) {
    await r.del(key);
    throw error;
  }
  await r.del(key);
  return new Response("run failed", { status: 500 });
}

/** A public demo must not let anyone spend the key without limit. */
export async function allowTicket(perHour = 40): Promise<boolean> {
  const r = await redis();
  const key = `rate:${new Date().toISOString().slice(0, 13)}`;
  const n = await r.incr(key);
  if (n === 1) await r.expire(key, 3600);
  return n <= perHour;
}
