import { Form, Link, redirect, useActionData, useLoaderData, useNavigation } from "react-router";
import { merchantRules, ordersCol, restoreOrders, seedIfEmpty, ticketsCol } from "../lib/store.server.ts";
import { openTicket } from "../lib/tickets.server.ts";
import { allowTicket } from "../lib/webhook.server.ts";

export async function loader() {
  await seedIfEmpty();
  return {
    rules: (await merchantRules()).text,
    orders: await (await ordersCol()).find({}, { projection: { _id: 0 } }).sort({ number: 1 }).toArray(),
    tickets: await (await ticketsCol()).find({}, { projection: { message: 1, status: 1, version: 1 } }).sort({ createdAt: -1 }).limit(10).toArray(),
  };
}

export async function action({ request }: { request: Request }) {
  const form = await request.formData();
  if (form.get("intent") === "reset") { await restoreOrders(); return redirect("/"); }
  const email = String(form.get("email") ?? "");
  const message = String(form.get("message") ?? "").trim();
  if (!email || !message) return { error: "Choose a customer and write a message." };
  if (!(await allowTicket())) return { error: "Demo limit reached, try again in an hour." };
  const ticket = await openTicket(email, message, String(form.get("version") ?? "v2"));
  return redirect(`/tickets/${ticket._id}`);
}

export default function Home() {
  const { rules, orders, tickets } = useLoaderData<typeof loader>();
  const error = useActionData() as { error?: string } | undefined;
  const busy = useNavigation().state !== "idle";
  return (
    <main>
      <h1>Refund agent with approval</h1>
      <p>You play both sides: write as a customer, then approve or reject as the store. The order changes only after approval, and the store's limits are enforced in code. Mock data; do not enter personal details. v1 is a short prompt; v2 checks eligibility first.</p>
      <div className="box"><strong>Merchant rule:</strong> {rules}</div>
      <Form method="post" className="box">
        <label>Customer<select name="email">{[...new Set(orders.map((o) => o.email))].map((e) => <option key={e}>{e}</option>)}</select></label>
        <label>Message<textarea name="message" rows={3} defaultValue="Hi, I'd like a refund for order 1001, the shirt doesn't fit." /></label>
        <label>Agent version<select name="version" defaultValue="v2"><option>v2</option><option>v1</option></select></label>
        <button disabled={busy}>{busy ? "Working…" : "Send"}</button>
        {error?.error && <p role="alert">{error.error}</p>}
      </Form>
      <h2>Orders</h2>
      <table>
        <thead><tr><th>Order</th><th>Customer</th><th>Item</th><th>Total</th><th>Status</th><th>Delivered</th></tr></thead>
        <tbody>{orders.map((o) => (
          <tr key={o.number}><td>{o.number}</td><td>{o.email}</td><td>{o.item}{o.finalSale ? " (final sale)" : ""}</td><td>{o.total}</td><td>{o.status}</td><td>{o.deliveredDaysAgo === null ? "-" : `${o.deliveredDaysAgo} days ago`}</td></tr>
        ))}</tbody>
      </table>
      <Form method="post"><button name="intent" value="reset">Reset demo orders</button></Form>
      <h2>Recent tickets</h2>
      <ul>{tickets.map((t) => <li key={t._id}><Link to={`/tickets/${t._id}`}>{t.message.slice(0, 70)}</Link> ({t.status}, {t.version})</li>)}</ul>
    </main>
  );
}
