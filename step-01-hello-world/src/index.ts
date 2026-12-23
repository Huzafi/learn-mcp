import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

// Build a fresh server for every request so concurrent requests never share
// one instance or any request state.
function createServer(): McpServer {
	const server = new McpServer({
		name: "learn-mcp-step-01",
		version: "1.0.0",
	});

	server.registerTool(
		"greet",
		{
			title: "Greet someone",
			description:
				"Return a friendly greeting for a person by name. Use this when the user asks you to greet, welcome or say hello to someone by name.",
			inputSchema: z.object({
				name: z
					.string()
					.trim()
					.min(1)
					.max(100)
					.describe("The name of the person to greet."),
			}),
			outputSchema: z.object({
				greeting: z.string().describe("The friendly greeting message."),
			}),
			annotations: {
				title: "Greet someone",
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		({ name }) => {
			const greeting = `Hello, ${name}! Welcome.`;
			return {
				content: [{ type: "text", text: greeting }],
				structuredContent: { greeting },
			};
		},
	);

	server.registerTool(
		"get_time",
		{
			title: "Get the current time",
			description:
				"Return the current time as an ISO 8601 timestamp, the resolved IANA time zone name and a human-readable local time. Use this for questions about the current time or date; pass an IANA time zone such as Europe/London or Asia/Karachi, or omit it for UTC.",
			inputSchema: z.object({
				timezone: z
					.string()
					.trim()
					.min(1)
					.max(100)
					.optional()
					.describe(
						"IANA time zone name such as Europe/London or Asia/Karachi. Omit to use UTC.",
					),
			}),
			outputSchema: z.object({
				iso: z.string().describe("Current instant in ISO 8601 format (UTC)."),
				timezone: z.string().describe("Resolved IANA time zone name."),
				localTime: z
					.string()
					.describe("Human-readable local time in that time zone."),
			}),
			annotations: {
				title: "Get the current time",
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: false,
				openWorldHint: false,
			},
		},
		({ timezone }) => {
			const requested = timezone ?? "UTC";
			try {
				const formatter = new Intl.DateTimeFormat("en-US", {
					timeZone: requested,
					dateStyle: "full",
					timeStyle: "long",
				});
				const now = new Date();
				const result = {
					iso: now.toISOString(),
					timezone: formatter.resolvedOptions().timeZone,
					localTime: formatter.format(now),
				};
				return {
					content: [
						{
							type: "text",
							text: `${result.localTime} (${result.timezone})`,
						},
					],
					structuredContent: result,
				};
			} catch {
				return {
					isError: true,
					content: [
						{
							type: "text",
							text: `Unknown time zone "${requested}". Use an IANA time zone name such as "Europe/London" or "Asia/Karachi", or omit timezone for UTC.`,
						},
					],
				};
			}
		},
	);

	return server;
}

// Created once at module level; the handler holds no request data.
const handler = createMcpHandler(createServer, { route: "/mcp" });

export default {
	fetch(request, env, ctx) {
		return handler(request, env, ctx);
	},
} satisfies ExportedHandler;
