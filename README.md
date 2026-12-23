# Refund agent with approval

A small support agent for a mock online store. A customer writes in, the agent reads the order and proposes a refund or a cancellation, and nothing changes until a person approves it.

Stack: TypeScript, Node.js 24, React Router 7+, OpenAI Agents SDK, MongoDB, Redis. Built with coding agents.

## What it is careful about

- **Approval is on record, not in the prompt.** The action tool changes an order only if the database holds an approval for that exact tool call.
- **Store limits are code.** Return window, final sale and refund ceiling are checked when the action runs, so neither the model nor an approval can pass them.
- **A customer sees only their own orders.** The lookup is filtered by the sender's email, whatever the message says.
- **Once means once.** A double click on approve runs one refund. A webhook delivered twice opens one ticket.
- **Every run leaves a trace:** model calls, tool calls, approvals, latency and tokens (cost too, if prices are set).

## Run it

    docker compose up -d
    cp .env.example .env      # add OPENAI_API_KEY
    npm install
    npm run build
    node --env-file=.env node_modules/@react-router/serve/bin.js ./build/server/index.js

## Test it

    npm test          # 10 tests against real MongoDB and Redis, with a scripted model, no key needed
    npm run eval      # 10 cases, agent v1 against v2, with the real model

## Limits

It is a demo: the store is seeded data, not Shopify; the approval page has no sign-in; an agent run is done inside the request. In production those would be the Shopify API, staff accounts and a job queue.
