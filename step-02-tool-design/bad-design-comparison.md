# Bad design vs. good design

The bad tool lives in `src/bad-design-notes.ts`. It is deliberately not imported
by `src/index.ts`, so only the good notes tools are registered and deployed.

| | Bad: `doStuff` | Good: `create_note` |
| --- | --- | --- |
| Name | `doStuff` says nothing about notes | `create_note` uses the user's words |
| Description | none | says when to use it: adding, saving, writing or creating a note |
| Input schema | `data: any`, no limits, no description | `text` described, trimmed, 1 to 2000 characters |
| Output | raw `JSON.stringify` | structured `{ note: { id, text, createdAt } }` plus a short text summary |
| Annotations | none | `readOnlyHint: false`, `destructiveHint: false` |

## Why the good version gets called correctly more often

The model never sees the handler code, only the name, description and schema.
`create_note` tells the model what job it does, when to choose it, exactly what
field to send (`text`) and how long it may be, and what shape will come back.
`doStuff` gives the model no clue when to call it, lets it send anything under a
meaningless field name, returns unlabeled JSON, and offers no annotation hints,
so wrong calls and wrong arguments are much more likely.
