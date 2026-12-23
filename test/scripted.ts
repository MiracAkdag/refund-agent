import { Usage, type Model, type ModelResponse } from "@openai/agents";

export type Turn = { call: string; args: object } | { say: string };

/** A model that follows a script, so the tests check the system and need no key. */
export function scripted(turns: Turn[]): Model {
  let i = 0;
  return {
    async getResponse(): Promise<ModelResponse> {
      const turn = turns[i++];
      if (!turn) throw new Error("script exhausted");
      const output: ModelResponse["output"] =
        "say" in turn
          ? [{ type: "message", role: "assistant", status: "completed", content: [{ type: "output_text", text: turn.say }] }]
          : [{ type: "function_call", callId: `call_${i}`, name: turn.call, status: "completed", arguments: JSON.stringify(turn.args) }];
      return { usage: new Usage({ requests: 1, inputTokens: 100, outputTokens: 10, totalTokens: 110 }), output };
    },
    getStreamedResponse() {
      throw new Error("not used");
    },
  };
}
