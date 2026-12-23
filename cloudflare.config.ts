import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "nyx-contact",
		compatibilityDate: "2026-12-23",
		workersDev: false,
		previewUrls: false,
		entrypoint,
		env: {
			RATE_LIMITER: bindings.rateLimit({
				namespace: "1001",
				simple: {
					limit: 5,
					period: 60,
				},
			}),
			TURNSTILE_SECRET_KEY: bindings.secret(),
			RESEND_API_KEY: bindings.secret(),
			// Forking? Change these three to your own.
			CONTACT_FROM_EMAIL: bindings.text("onboarding@resend.dev"),
			CONTACT_TO_EMAIL: bindings.text("contact@islamzaoui.top"),
			ALLOWED_ORIGINS: bindings.text("https://islamzaoui.top,https://www.islamzaoui.top"),
		},
	},
});
