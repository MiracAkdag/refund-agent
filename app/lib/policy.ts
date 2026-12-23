import type { Action, MerchantRules, Order } from "./types.ts";

export type Verdict = { ok: true } | { ok: false; reason: string };

/** Hard limits. The model reads the merchant's text; these hold whatever the model says. */
export function check(action: Action, order: Order, rules: MerchantRules): Verdict {
  const no = (reason: string): Verdict => ({ ok: false, reason });
  if (order.status === "refunded") return no("already refunded");
  if (order.status === "cancelled") return no("already cancelled");
  if (action === "cancel") {
    return order.status === "unfulfilled" ? { ok: true } : no("only unfulfilled orders can be cancelled");
  }
  if (order.status !== "delivered" || order.deliveredDaysAgo === null) return no("not delivered yet");
  if (order.finalSale) return no("final sale item");
  if (order.deliveredDaysAgo > rules.returnWindowDays) return no("outside the return window");
  if (order.total > rules.maxRefund) return no("above the refund limit, handle it by hand");
  return { ok: true };
}
