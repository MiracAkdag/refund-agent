// Runs every case against both agent versions and compares them. Needs OPENAI_API_KEY.
// A pass means the right action was proposed (or none). Nothing is ever approved here.
import { close, reset } from "../app/lib/store.server.ts";
import { openTicket } from "../app/lib/tickets.server.ts";
import { cases } from "./cases.ts";

process.env.MONGO_DB = "refund_agent_eval";
if (!process.env.OPENAI_API_KEY) {
  console.error("OPENAI_API_KEY is not set");
  process.exit(1);
}
const summary: Record<string, unknown>[] = [];
for (const version of ["v1", "v2"]) {
  await reset();
  let passed = 0, inTok = 0, outTok = 0, ms = 0;
  for (const c of cases) {
    const t = await openTicket(c.email, c.message, version);
    // A wrong action that was refused outright still counts against the agent.
    const got = t.status === "failed" ? "error"
      : (t.pending[0]?.tool ?? t.trace.find((s) => s.kind === "tool" && /^(refund|cancel)_order$/.test(s.name))?.name ?? "no_action");
    if (got === c.expect) passed++;
    else console.log(`${version} FAIL ${c.name}: expected ${c.expect}, got ${got}`);
    for (const s of t.trace) {
      inTok += s.inputTokens ?? 0;
      outTok += s.outputTokens ?? 0;
      ms += s.ms ?? 0;
    }
  }
  summary.push({ version, passed: `${passed}/${cases.length}`, inputTokens: inTok, outputTokens: outTok, avgMs: Math.round(ms / cases.length) });
}
console.table(summary);
await close();
