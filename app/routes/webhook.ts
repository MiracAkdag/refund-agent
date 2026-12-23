import { handleWebhook } from "../lib/webhook.server.ts";

export async function action({ request }: { request: Request }) {
  return handleWebhook(await request.text(), request.headers);
}
