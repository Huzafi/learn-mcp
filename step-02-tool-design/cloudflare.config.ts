import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-02",
		compatibilityDate: "2026-12-23",
		entrypoint,
		env: {
			NOTES: bindings.kv({ id: "73ef37430d3840a293e3bb438b151b72" }),
		},
	},
});
