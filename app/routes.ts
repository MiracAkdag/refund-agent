import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("tickets/:id", "routes/ticket.tsx"),
  route("webhooks/support", "routes/webhook.ts"),
] satisfies RouteConfig;
