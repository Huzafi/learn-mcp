import { exports } from "cloudflare:workers";
import {
	Client,
	StreamableHTTPClientTransport,
	type FetchLike,
} from "@modelcontextprotocol/client";
import { expect, it } from "vite-plus/test";

// Send the MCP client's requests straight to the Worker in the test runtime.
const workerFetch: FetchLike = (url, init) => exports.default.fetch(url, init);

type ToolResult = {
	content: Array<{ type: string; text?: string }>;
	isError?: boolean;
	structuredContent?: unknown;
};

type CreatedNote = { id: string; text: string; createdAt: string };

function textOf(result: ToolResult): string {
	return result.content
		.map((block) => (block.type === "text" ? (block.text ?? "") : ""))
		.join(" ");
}

async function withClient<T>(run: (client: Client) => Promise<T>): Promise<T> {
	const client = new Client(
		{ name: "notes-test", version: "1.0.0" },
		{ versionNegotiation: { mode: { pin: "2026-07-28" } } },
	);
	const transport = new StreamableHTTPClientTransport(
		new URL("https://example.com/mcp"),
		{ fetch: workerFetch },
	);

	await client.connect(transport);

	try {
		return await run(client);
	} finally {
		await client.close();
	}
}

// Send a legacy (claim-less) tools/call request straight to the Worker.
async function postCreateNote(id: number, text: string): Promise<Response> {
	return exports.default.fetch("https://example.com/mcp", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			accept: "application/json, text/event-stream",
		},
		body: JSON.stringify({
			jsonrpc: "2.0",
			id,
			method: "tools/call",
			params: { name: "create_note", arguments: { text } },
		}),
	});
}

it("keeps 20 concurrent create_note calls separate and stores them in KV", async () => {
	await withClient(async (client) => {
		const texts = Array.from(
			{ length: 20 },
			(_unused, index) => `Concurrent account note ${index + 1}`,
		);

		const results = await Promise.all(
			texts.map((text) =>
				client.callTool({ name: "create_note", arguments: { text } }),
			),
		);

		expect(results).toHaveLength(texts.length);

		const created = results.map((result, index) => {
			expect(result.isError).not.toBe(true);

			const note = (result.structuredContent as { note: CreatedNote }).note;
			expect(note.text).toBe(texts[index]);
			expect(note.id).toMatch(
				/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
			);

			return note;
		});

		// Every call got its own server-generated id, not a shared one.
		expect(new Set(created.map((note) => note.id)).size).toBe(texts.length);

		// Each note is readable in a later request, proving it was stored in KV.
		const reads = await Promise.all(
			created.map((note) =>
				client.callTool({ name: "get_note", arguments: { id: note.id } }),
			),
		);

		reads.forEach((result, index) => {
			expect(result.isError).not.toBe(true);
			const read = (result.structuredContent as { note: CreatedNote }).note;
			expect(read.text).toBe(created[index]?.text);
		});
	});
});

it("does not reuse a server while an earlier request is still open", async () => {
	const texts = Array.from(
		{ length: 20 },
		(_unused, index) => `Legacy open request note ${index + 1}`,
	);
	const responses: Response[] = [];
	const bodies: string[] = [];

	try {
		// Leave every response body unread until all requests are in flight.
		// The legacy SSE response keeps each request's server connected until
		// its body is consumed or cancelled. With the McpServer created once at
		// module level instead of inside the factory, this test fails.
		const settled = await Promise.allSettled(
			texts.map((text, index) => postCreateNote(index + 1, text)),
		);

		for (const result of settled) {
			if (result.status === "fulfilled") responses.push(result.value);
		}
		const rejected = settled.find(
			(result): result is PromiseRejectedResult => result.status === "rejected",
		);
		if (rejected !== undefined) throw rejected.reason;
	} finally {
		// Consume every body, and cancel any body that could not be read.
		const settledBodies = await Promise.allSettled(
			responses.map(async (response) => {
				if (response.bodyUsed) return "";
				return response.text();
			}),
		);
		for (const result of settledBodies) {
			bodies.push(result.status === "fulfilled" ? result.value : "");
		}
		await Promise.all(
			responses.map(async (response) => {
				if (response.body !== null && !response.bodyUsed) {
					await response.body.cancel().catch(() => {});
				}
			}),
		);
	}

	for (let index = 0; index < responses.length; index++) {
		const response = responses[index];

		expect(response?.status, `request ${index + 1}`).toBe(200);
		expect(bodies[index], `request ${index + 1}`).toContain("Created note");
		expect(bodies[index], `request ${index + 1}`).toContain(texts[index]);
	}
});

it("returns recoverable errors that point to list_notes", async () => {
	await withClient(async (client) => {
		const missingGet = await client.callTool({
			name: "get_note",
			arguments: { id: crypto.randomUUID() },
		});
		expect(missingGet.isError).toBe(true);
		expect(textOf(missingGet)).toContain("list_notes");

		const missingDelete = await client.callTool({
			name: "delete_note",
			arguments: { id: crypto.randomUUID() },
		});
		expect(missingDelete.isError).toBe(true);
		expect(textOf(missingDelete)).toContain("list_notes");

		const invalidGet = await client.callTool({
			name: "get_note",
			arguments: { id: "not-a-note-id" },
		});
		expect(invalidGet.isError).toBe(true);
		expect(textOf(invalidGet)).toContain("list_notes");

		const invalidDelete = await client.callTool({
			name: "delete_note",
			arguments: { id: "" },
		});
		expect(invalidDelete.isError).toBe(true);
		expect(textOf(invalidDelete)).toContain("list_notes");

		const emptyText = await client.callTool({
			name: "create_note",
			arguments: { text: "   " },
		});
		expect(emptyText.isError).toBe(true);
		expect(textOf(emptyText)).toContain("1 to 2000 characters");
		expect(textOf(emptyText)).not.toContain("Call list_notes");

		const tooLong = await client.callTool({
			name: "create_note",
			arguments: { text: "x".repeat(2001) },
		});
		expect(tooLong.isError).toBe(true);
		expect(textOf(tooLong)).toContain("1 to 2000 characters");
		expect(textOf(tooLong)).not.toContain("Call list_notes");

		const badLimit = await client.callTool({
			name: "list_notes",
			arguments: { limit: 0 },
		});
		expect(badLimit.isError).toBe(true);
		expect(textOf(badLimit)).toContain("between 1 and 50");
		expect(textOf(badLimit)).not.toContain("Call list_notes");
	});
});

it("lists notes as summaries and deletes a note", async () => {
	await withClient(async (client) => {
		const text = "Called Ali at Karachi Foods, wants a price list on Friday";
		const create = await client.callTool({
			name: "create_note",
			arguments: { text },
		});
		expect(create.isError).not.toBe(true);
		const note = (create.structuredContent as { note: CreatedNote }).note;

		const list = await client.callTool({
			name: "list_notes",
			arguments: { sort: "newest", limit: 50 },
		});
		expect(list.isError).not.toBe(true);
		expect(textOf(list)).toContain("user-entered data");

		const listed = list.structuredContent as {
			notes: Array<{ id: string; preview: string; createdAt: string }>;
			total: number;
			returned: number;
		};
		expect(
			listed.notes.some(
				(summary) =>
					summary.id === note.id && summary.preview.includes("Karachi Foods"),
			),
		).toBe(true);
		expect(listed.returned).toBe(listed.notes.length);

		const remove = await client.callTool({
			name: "delete_note",
			arguments: { id: note.id },
		});
		expect(remove.isError).not.toBe(true);
		expect(remove.structuredContent).toEqual({ deleted: true, id: note.id });

		const afterDelete = await client.callTool({
			name: "get_note",
			arguments: { id: note.id },
		});
		expect(afterDelete.isError).toBe(true);
		expect(textOf(afterDelete)).toContain("list_notes");
	});
});

it("lists notes as resources, serves the template, and reads one by URI", async () => {
	await withClient(async (client) => {
		const text = "Called Hotel Lira about 200 plates, wants the price list on Friday";
		const create = await client.callTool({
			name: "create_note",
			arguments: { text },
		});
		expect(create.isError).not.toBe(true);
		const note = (create.structuredContent as { note: CreatedNote }).note;

		const templates = await client.listResourceTemplates();
		expect(
			templates.resourceTemplates.some(
				(template) =>
					template.name === "note" && template.uriTemplate === "note://{id}",
			),
		).toBe(true);

		const list = await client.listResources();
		const resource = list.resources.find(
			(entry) => entry.uri === `note://${note.id}`,
		);
		expect(resource).toBeDefined();
		expect(resource?.mimeType).toBe("text/plain");
		expect(resource?.title).toContain("Hotel Lira");

		const read = await client.readResource({ uri: `note://${note.id}` });
		const content = read.contents[0];
		expect(content).toBeDefined();
		expect(content?.uri).toBe(`note://${note.id}`);
		expect(content?.mimeType).toBe("text/plain");
		expect(content !== undefined && "text" in content ? content.text : "").toContain(
			text,
		);
	});
});

it("returns clear errors for a missing or invalid note resource URI", async () => {
	await withClient(async (client) => {
		const missingUri = `note://${crypto.randomUUID()}`;
		await expect(client.readResource({ uri: missingUri })).rejects.toThrow(
			/No note with id/,
		);

		await expect(
			client.readResource({ uri: "note://not-a-uuid" }),
		).rejects.toThrow(/No note with id/);
	});
});

it("stops listing and reading a note after it is deleted", async () => {
	await withClient(async (client) => {
		const create = await client.callTool({
			name: "create_note",
			arguments: { text: "Note to delete through the resource list" },
		});
		const note = (create.structuredContent as { note: CreatedNote }).note;

		const before = await client.listResources(undefined, {
			cacheMode: "bypass",
		});
		expect(before.resources.some((r) => r.uri === `note://${note.id}`)).toBe(
			true,
		);

		const remove = await client.callTool({
			name: "delete_note",
			arguments: { id: note.id },
		});
		expect(remove.isError).not.toBe(true);

		const after = await client.listResources(undefined, {
			cacheMode: "bypass",
		});
		expect(after.resources.some((r) => r.uri === `note://${note.id}`)).toBe(
			false,
		);

		await expect(
			client.readResource(
				{ uri: `note://${note.id}` },
				{ cacheMode: "bypass" },
			),
		).rejects.toThrow(/No note with id/);
	});
});

function promptText(
	result: Awaited<ReturnType<Client["getPrompt"]>>,
): string {
	return result.messages
		.map((message) =>
			message.content.type === "text" ? message.content.text : "",
		)
		.join(" ");
}

it("offers the summarize_notes prompt, with and without a tag", async () => {
	await withClient(async (client) => {
		const list = await client.listPrompts();
		const prompt = list.prompts.find((p) => p.name === "summarize_notes");
		expect(prompt).toBeDefined();
		const tagArg = prompt?.arguments?.find((a) => a.name === "tag");
		expect(tagArg).toBeDefined();
		expect(tagArg?.required).toBe(false);

		const withoutTag = await client.getPrompt({ name: "summarize_notes" });
		const withoutTagText = promptText(withoutTag);
		expect(withoutTagText).toContain("all of my saved notes");
		expect(withoutTagText).toContain("list_notes");
		expect(withoutTagText).toContain("note://");

		const withTag = await client.getPrompt({
			name: "summarize_notes",
			arguments: { tag: "hotel-lira" },
		});
		const withTagText = promptText(withTag);
		expect(withTagText).toContain('mention "hotel-lira"');
		expect(withTagText).toContain("get_note");
		expect(withTagText).toContain("resources/read");
	});
});
