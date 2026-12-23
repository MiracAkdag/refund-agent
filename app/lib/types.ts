export type Order = {
  number: string;
  email: string;
  item: string;
  total: number;
  status: "unfulfilled" | "delivered" | "cancelled" | "refunded";
  deliveredDaysAgo: number | null;
  finalSale: boolean;
};

export type MerchantRules = { text: string; returnWindowDays: number; maxRefund: number };

export type Action = "refund" | "cancel";

export type Step = {
  kind: "model" | "tool" | "approval" | "rejection" | "error";
  name: string;
  detail: string;
  ms?: number;
  inputTokens?: number;
  outputTokens?: number;
};

export type Pending = { callId: string; tool: string; args: string };

export type Ticket = {
  _id: string;
  email: string;
  message: string;
  version: string;
  status: "running" | "waiting" | "deciding" | "done" | "failed";
  pending: Pending[];
  approvedCalls: string[];
  reply: string;
  runState: string | null;
  trace: Step[];
  createdAt: Date;
};
