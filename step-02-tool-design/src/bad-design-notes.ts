// Deliberately badly designed example for comparison only. This file is NOT
// imported by src/index.ts, so this bad tool is never registered or deployed.
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export function registerBadNotesTool(server: McpServer): void {
	server.registerTool(
		"doStuff",
		{
			// Deliberately no description and a vague name.
			inputSchema: z.object({
				// Deliberately loose: any type, no length limit, no description.
				data: z.any(),
			}),
		},
		async (args) => ({
			// Deliberately unstructured: no output schema and no human summary.
			content: [{ type: "text", text: JSON.stringify(args) }],
		}),
	);
}
