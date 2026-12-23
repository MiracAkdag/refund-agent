import { Form, Link, redirect, useLoaderData, useNavigation } from "react-router";
import { check } from "../lib/policy.ts";
import { merchantRules, ordersCol, ticketsCol } from "../lib/store.server.ts";
import { decide } from "../lib/tickets.server.ts";

export async function loader({ params }: { params: { id?: string } }) {
  const ticket = await (await ticketsCol()).findOne({ _id: params.id }, { projection: { runState: 0, approvedCalls: 0 } });
  if (!ticket) throw new Response("not found", { status: 404 });
  const inTok = ticket.trace.reduce((n, s) => n + (s.inputTokens ?? 0), 0);
  const outTok = ticket.trace.reduce((n, s) => n + (s.outputTokens ?? 0), 0);
  const pin = Number(process.env.PRICE_INPUT_PER_M), pout = Number(process.env.PRICE_OUTPUT_PER_M);
  // What the person is approving, in words, including what the store limits will say.
  const rules = await merchantRules();
  const notes: Record<string, string> = {};
  for (const p of ticket.pending) {
    const number = String(JSON.parse(p.args).orderNumber).replace(/^#/, "");
    const order = await (await ordersCol()).findOne({ number, email: ticket.email });
    if (!order) { notes[p.callId] = "no such order for this customer"; continue; }
    const v = check(p.tool === "cancel_order" ? "cancel" : "refund", order, rules);
    notes[p.callId] = `${order.item}, ${order.total}: ${v.ok ? "within store limits" : v.reason}`;
  }
  return {
    ticket, inTok, outTok, notes,
    cost: pin && pout ? (inTok * pin + outTok * pout) / 1_000_000 : null,
    ms: ticket.trace.reduce((n, s) => n + (s.ms ?? 0), 0),
  };
}

export async function action({ request, params }: { request: Request; params: { id?: string } }) {
  const decision = (await request.formData()).get("decision") === "approve" ? "approve" : "reject";
  await decide(params.id!, decision);
  return redirect(`/tickets/${params.id}`);
}

export default function TicketPage() {
  const { ticket, inTok, outTok, cost, ms, notes } = useLoaderData<typeof loader>();
  const busy = useNavigation().state !== "idle";
  return (
    <main>
      <p><Link to="/">← back</Link></p>
      <h1>Ticket ({ticket.status})</h1>
      <div className="box"><strong>{ticket.email}:</strong> {ticket.message}</div>
      {ticket.status === "waiting" && (
        <Form method="post" className="box">
          <p><strong>Waiting for you.</strong> The agent wants to run:</p>
          {ticket.pending.map((p) => <p key={p.callId}><span className="mono">{p.tool} {p.args}</span><br />{notes[p.callId]}</p>)}
          <button name="decision" value="approve" disabled={busy}>Approve</button>
          <button name="decision" value="reject" disabled={busy}>Reject</button>
        </Form>
      )}
      {ticket.reply && <div className="box"><strong>Agent:</strong> {ticket.reply}</div>}
      <h2>Trace</h2>
      <p>Version {ticket.version} · {ms} ms · {inTok} tokens in, {outTok} out{cost === null ? "" : ` · $${cost.toFixed(5)}`}</p>
      <table>
        <thead><tr><th>Step</th><th>Detail</th><th>ms</th><th>Tokens</th></tr></thead>
        <tbody>{ticket.trace.map((s, i) => (
          <tr key={i}><td>{s.kind}: {s.name}</td><td className="mono">{s.detail}</td><td>{s.ms ?? ""}</td><td>{s.inputTokens === undefined ? "" : `${s.inputTokens}/${s.outputTokens}`}</td></tr>
        ))}</tbody>
      </table>
    </main>
  );
}
