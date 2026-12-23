https://learn-mcp-step-01.huzafi.workers.dev/mcp

# Step 01: Hello World — notes

## What was built

A minimal remote MCP server for Stockroom, deployed to Cloudflare Workers as `learn-mcp-step-01` and served over Streamable HTTP at `/mcp`, with no auth yet.

- Uses Cloudflare's stateless `createMcpHandler` from `agents/mcp/server` with MCP SDK v2 (`@modelcontextprotocol/server@2.4.0`, the peer version for `agents@0.37.1`). The handler is created once at module level, and its factory builds a fresh `McpServer` and registers the tools for every request. Nothing request-specific is kept in module scope.
- Tools:
  - `greet`: requires a `name` string (1–100 characters) and returns `Hello, <name>! Welcome.`
  - `get_time`: takes an optional IANA `timezone` (defaults to UTC) and returns an ISO 8601 timestamp, the resolved IANA time zone name and a human-readable local time. An invalid timezone returns a clear `isError` tool result instead of throwing.
- Both tools use Zod 4 schemas wrapped in `z.object(...)`, model-facing descriptions, correct annotations and structured content alongside a short text summary.
- TypeScript 7 is used for type-checking only (`noEmit`); Cloudflare's Vite plugin builds the Worker. `compatibilityDate` is `2026-12-22`, with no `nodejs_compat` flag because Node.js compatibility is on by default for compatibility dates from 2026-08-04.
- Observability from the `cf init` scaffold was removed for step 1 to keep the server minimal; it should come back in step 17.

## How to run, test and deploy

From `step-01-hello-world/`:

```text
npm run dev
npm run test
npx cf deploy
```

## Note on the stage 5 tests

`test/stateless.test.ts` has two tests:

1. `keeps 20 concurrent greet calls separate` — sends 20 concurrent `tools/call` requests to `greet` with different names and asserts each response contains the exact greeting for its own name.
2. `does not reuse a server while an earlier request is still open` — sends 20 legacy-lane `tools/call` requests, leaves the response bodies unread until all requests are in flight, then checks every response and consumes or cancels every body in a `finally` block.

When `McpServer` creation was temporarily moved to module level in a test experiment, the second test failed, but with a protocol error (`-32602`, missing the required `_meta` envelope for protocol revision 2026-07-28) and not with the "still serving another request" guard. The exact reason was not found. With `McpServer` created per request, both tests pass.

## Reflection

What I Learned : Maine ye Seekha ke Kaise MCP server bnta hai or Tools kaise banaye jaate hain mcp server pr
What was Hard and How I got Past it : Mujhe MCP Inspector Run krne mae thori Mushkilat ka Samna krna para kyunke Token ka Issue Aarha tha uske baad maine claude ki madad se us Issue ko Fix kr lia 
What I will learn next my own : Mae ab Inshallah mcp servers ke bare mae or malommat hasil karon ga r Agent Factory Book mae se bhi mcp servers wale topic ko parhun ga 