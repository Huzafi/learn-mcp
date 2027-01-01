import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-03",
		compatibilityDate: "2026-12-30",
		entrypoint,
		env: {
			NOTES: bindings.kv({ id: "3437eb6d4b2b4147b66da78192ec6f04" }),
		},
	},
});
