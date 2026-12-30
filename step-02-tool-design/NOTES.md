https://learn-mcp-step-02.huzafi.workers.dev/mcp

# Step 02: Designing Good Tools — notes

## What was built

The step 1 server was refactored into a notes toolset for Stockroom, deployed to Cloudflare Workers as `learn-mcp-step-02` and served over Streamable HTTP at `/mcp`. Notes are stored in Cloudflare Workers KV (binding `NOTES`), not in the Worker's memory, so every copy of the Worker can read them.

- Uses Cloudflare's stateless `createMcpHandler` from `agents/mcp/server` with MCP SDK v2 (`@modelcontextprotocol/server@2.4.0`). The handler is created once at module level, and its factory builds a fresh `McpServer` for every request.
- Tools:
  - `list_notes`: lists saved notes as short previews with `id`, `preview` and `createdAt`; takes an optional `sort` (`newest` or `oldest`, default `newest`) and `limit` (1–50, default 20). Marked `readOnlyHint: true`.
  - `get_note`: reads one note in full by UUID id. Marked `readOnlyHint: true`.
  - `create_note`: saves a new note with 1–2000 characters of text and assigns a server-generated UUID id. Marked `readOnlyHint: false`.
  - `delete_note`: deletes one note by UUID id. Marked `destructiveHint: true`.
- Input and output schemas use Zod 4, wrapped in `z.object(...)`. Every tool returns structured content alongside a short text summary.
- Missing notes and invalid inputs return clear `isError` results that point the model to `list_notes` instead of throwing.
- Note text is labelled as user-entered data, not instructions.
- A deliberately bad tool example is in `src/bad-design-notes.ts` (not registered or deployed), compared with `create_note` in `bad-design-comparison.md`.
- `compatibilityDate` is `2026-12-23`.

## How to run, test and deploy

From `step-02-tool-design/`:

```text
npm run dev
npm run test
npm run typecheck
npx cf deploy
```

## Note on the tests

`test/stateless.test.ts` has four tests:

1. `keeps 20 concurrent create_note calls separate and stores them in KV` — sends 20 concurrent `create_note` calls, checks each got its own UUID id and text, then reads each note back with `get_note`.
2. `does not reuse a server while an earlier request is still open` — sends 20 legacy `tools/call` requests, leaves the response bodies unread until all requests are in flight, then checks every response and consumes or cancels every body in a `finally` block.
3. `returns recoverable errors that point to list_notes` — checks missing notes, invalid ids, empty or too-long note text and a bad `limit` return clear `isError` results.
4. `lists notes as summaries and deletes a note` — creates a note, checks `list_notes` returns its summary, deletes it, then checks `get_note` returns an error pointing to `list_notes`.

Last run: `npm run test` passed (4 passed), and `npm run typecheck` passed.

## Testing in Claude and ChatGPT

In ChatGPT I selected the `learn-mcp-step-02` server first. In both Claude and ChatGPT, I asked the assistant to save a note without naming any tool, and both saved it.

I also tested all 4 tools in MCP Inspector against the live URL and they worked.

## Reflection

What I Learned : Maine is Step mae ye seekha ke kaise jo initially step 1 mae jo humne 2 tools banaye the greetings and get time wale uski jaga is dafa humne real world ke or usse thore or ziada kaam ke 4 tools build kiye related to (notes)

What was Hard and How I got Past it : Mujhe Mushkil wohi hoi Screenshots lene mae ke sahi tarah se screnshots capture naho ho rhe the jisme properly ye nazr aarha ho ke 2 platforms (claude , chatgpt) properly show karen ke usne meri mcp apps wale tool ko use krke notes save kiye hain

What I will learn next my own : Ab Mujhe aagye ye seekhna hai ke practice questions karon ga or isse related Agent factory ki Book parhun ga related to mcp servers
