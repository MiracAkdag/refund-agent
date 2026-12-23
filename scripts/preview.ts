// Puts one scripted ticket in the local database so the approval page can be seen without a key.
// The model is scripted; everything after it (tools, approval, store limits, trace) is the real code.
import { scripted } from "../test/scripted.ts";
import { close, reset } from "../app/lib/store.server.ts";
import { openTicket } from "../app/lib/tickets.server.ts";

await reset();
const model = scripted([
  { call: "get_order", args: { orderNumber: "1001" } },
  { call: "check_eligibility", args: { orderNumber: "1001", action: "refund" } },
  { call: "refund_order", args: { orderNumber: "1001" } },
]);
const ticket = await openTicket("ada@example.com", "Hi, I'd like a refund for order 1001, the shirt doesn't fit.", "v2", model);
console.log(ticket.status, `/tickets/${ticket._id}`);
await close();
