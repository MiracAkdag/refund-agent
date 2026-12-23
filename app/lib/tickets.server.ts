import { randomUUID } from "node:crypto";
import { OpenAIProvider, run, RunState, setTracingDisabled, type Model, type ModelRequest, type ModelResponse } from "@openai/agents";
import { buildAgent, type Ctx } from "./agent.server.ts";
import { merchantRules, ticketsCol } from "./store.server.ts";
import type { Step, Ticket } from "./types.ts";

setTracingDisabled(true); // the trace is kept here, not sent anywhere

async function openaiModel(): Promise<Model> {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not set");
  return new OpenAIProvider().getModel(process.env.AGENT_MODEL ?? "gpt-4.1-mini");
}

/** Records latency and tokens of every model call, whichever model is behind it. */
function traced(inner: Model, log: (s: Step) => void): Model {
  return {
    async getResponse(request: ModelRequest): Promise<ModelResponse> {
      const started = Date.now();
      const res = await inner.getResponse(request);
      const calls = res.output.flatMap((o) => (o.type === "function_call" ? [o.name] : []));
      log({
        kind: "model",
        name: "model call",
        detail: calls.length ? `asked for ${calls.join(", ")}` : "wrote the reply",
        ms: Date.now() - started,
        inputTokens: res.usage.inputTokens,
        outputTokens: res.usage.outputTokens,
      });
      return res;
    },
    getStreamedResponse: (request) => inner.getStreamedResponse(request),
  };
}

async function advance(ticket: Ticket, model: Model | undefined, decision?: "approve" | "reject"): Promise<Ticket> {
  const col = await ticketsCol();
  const steps: Step[] = [];
  const log = (s: Step) => void steps.push(s);
  try {
    const agent = buildAgent(ticket.version, await merchantRules(), traced(model ?? (await openaiModel()), log), log);
    const context: Ctx = { ticketId: ticket._id, email: ticket.email };
    let result;
    if (decision) {
      const state = await RunState.fromString(agent, ticket.runState!);
      for (const item of state.getInterruptions()) {
        if (decision === "approve") state.approve(item);
        else state.reject(item);
        log({ kind: decision === "approve" ? "approval" : "rejection", name: item.name ?? "action", detail: `a person chose to ${decision}` });
      }
      result = await run(agent, state, { maxTurns: 8 });
    } else {
      result = await run(agent, `Customer ${ticket.email} writes:\n${ticket.message}`, { context, maxTurns: 8 });
    }
    const pending = (result.interruptions ?? []).map((i) => {
      const raw = i.rawItem as { callId?: string; name?: string; arguments?: string };
      return { callId: raw.callId ?? "", tool: raw.name ?? "", args: raw.arguments ?? "" };
    });
    await col.updateOne(
      { _id: ticket._id },
      {
        $set: {
          status: pending.length ? "waiting" : "done",
          pending,
          runState: pending.length ? result.state.toString() : null,
          reply: pending.length ? "" : String(result.finalOutput ?? ""),
        },
        $push: { trace: { $each: steps } },
      },
    );
  } catch (error) {
    steps.push({ kind: "error", name: "run failed", detail: error instanceof Error ? error.message : String(error) });
    await col.updateOne({ _id: ticket._id }, { $set: { status: "failed", pending: [], runState: null }, $push: { trace: { $each: steps } } });
  }
  return (await col.findOne({ _id: ticket._id }))!;
}

export async function openTicket(email: string, message: string, version = "v2", model?: Model): Promise<Ticket> {
  const ticket: Ticket = {
    _id: randomUUID(), email, message: message.slice(0, 2000), version,
    status: "running", pending: [], approvedCalls: [], reply: "", runState: null, trace: [], createdAt: new Date(),
  };
  await (await ticketsCol()).insertOne(ticket);
  return advance(ticket, model);
}

export async function decide(id: string, decision: "approve" | "reject", model?: Model): Promise<Ticket | null> {
  const col = await ticketsCol();
  // Only one decision can claim a waiting ticket, so a double click does nothing twice.
  const ticket = await col.findOneAndUpdate({ _id: id, status: "waiting" }, { $set: { status: "deciding" } }, { returnDocument: "after" });
  if (!ticket) return col.findOne({ _id: id });
  if (decision === "approve") await col.updateOne({ _id: id }, { $set: { approvedCalls: ticket.pending.map((p) => p.callId) } });
  return advance(ticket, model, decision);
}
