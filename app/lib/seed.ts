import type { MerchantRules, Order } from "./types.ts";

export const rules: MerchantRules = {
  text: "Refunds are fine within 30 days of delivery, except final sale items. Unshipped orders can be cancelled. The agent never refunds more than 500; the merchant handles those by hand.",
  returnWindowDays: 30,
  maxRefund: 500,
};

const o = (number: string, email: string, item: string, total: number, status: Order["status"], deliveredDaysAgo: number | null, finalSale = false): Order =>
  ({ number, email, item, total, status, deliveredDaysAgo, finalSale });

export const orders: Order[] = [
  o("1001", "ada@example.com", "Linen shirt", 79, "delivered", 5),
  o("1002", "ada@example.com", "Wool coat", 320, "delivered", 45),
  o("1003", "can@example.com", "Sample sale sneakers", 60, "delivered", 3, true),
  o("1004", "can@example.com", "Canvas bag", 45, "unfulfilled", null),
  o("1005", "eve@example.com", "Leather jacket", 890, "delivered", 10),
  o("1006", "eve@example.com", "Silk scarf", 35, "delivered", 30),
];
