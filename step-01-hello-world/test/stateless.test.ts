import { exports } from "cloudflare:workers";
import {
	Client,
	StreamableHTTPClientTransport,
	type FetchLike,
} from "@modelcontextprotocol/client";
import { expect, it } from "vite-plus/test";

// Send the MCP client's requests straight to the Worker in the test runtime.
const workerFetch: FetchLike = (url, init) => exports.default.fetch(url, init);

// Send a legacy (claim-less) tools/call request straight to the Worker.
async function postToolCall(id: number, name: string): Promise<Response> {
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
			params: { name: "greet", arguments: { name } },
		}),
	});
}

it("keeps 20 concurrent greet calls separate", async () => {
	const client = new Client(
		{ name: "stateless-test", version: "1.0.0" },
		{ versionNegotiation: { mode: { pin: "2026-07-28" } } },
	);
	const transport = new StreamableHTTPClientTransport(
		new URL("https://example.com/mcp"),
		{ fetch: workerFetch },
	);

	await client.connect(transport);

	try {
		const names = Array.from(
			{ length: 20 },
			(_unused, index) => `Learner ${index + 1}`,
		);

		const results = await Promise.all(
			names.map((name) =>
				client.callTool({ name: "greet", arguments: { name } }),
			),
		);

		expect(results).toHaveLength(names.length);

		results.forEach((result, index) => {
			expect(result.isError).not.toBe(true);

			const text = result.content
				.filter((block) => block.type === "text")
				.map((block) => block.text)
				.join(" ");

			expect(text).toBe(`Hello, ${names[index]}! Welcome.`);
		});
	} finally {
		await client.close();
	}
});

it("does not reuse a server while an earlier request is still open", async () => {
	const names = Array.from(
		{ length: 20 },
		(_unused, index) => `Learner ${index + 1}`,
	);
	const responses: Response[] = [];
	const bodies: string[] = [];

	try {
		// Leave every response body unread until all requests are in flight.
		// The legacy SSE response keeps each request's server connected until
		// its body is consumed or cancelled.
		const settled = await Promise.allSettled(
			names.map((name, index) => postToolCall(index + 1, name)),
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

		expect(response.status, `request ${index + 1}`).toBe(200);
		expect(bodies[index]).toContain(`Hello, ${names[index]}! Welcome.`);
	}
});
