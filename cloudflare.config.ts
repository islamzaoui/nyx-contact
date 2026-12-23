import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "nyx-contact",
		compatibilityDate: "2026-12-17",
		entrypoint,
		env: {},
	},
});
