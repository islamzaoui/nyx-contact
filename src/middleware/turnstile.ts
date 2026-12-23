import { getConnInfo } from "@hono/cloudflare-workers";
import { baseFactory } from "@/lib/factory";
import { failure } from "@/lib/response";
import { Turnstile, TurnstileVerificationError } from "@/services/turnstile";

export const TURNSTILE_HEADER = "cf-turnstile-response";

// Siteverify failures caused by our configuration or Cloudflare, not by the client's token
const SERVER_ERROR_CODES = new Set(["missing-input-secret", "invalid-input-secret", "bad-request", "internal-error"]);

export const turnstile = baseFactory.defineMiddleware(async (c, next) => {
	const token = c.req.header(TURNSTILE_HEADER);
	if (!token) {
		return failure(c, 400, "TURNSTILE_TOKEN_MISSING", "Missing Turnstile token");
	}

	const result = await new Turnstile(c.env.TURNSTILE_SECRET_KEY).verify({
		token,
		remoteIp: getConnInfo(c).remote.address,
	});

	if (result.isErr()) {
		const { error } = result;
		const isClientError =
			error instanceof TurnstileVerificationError && !error.codes.some((code) => SERVER_ERROR_CODES.has(code));

		if (isClientError) {
			return failure(c, 403, "TURNSTILE_VERIFICATION_FAILED", "Turnstile verification failed");
		}

		console.error("Turnstile unavailable:", error.message);
		return failure(c, 503, "TURNSTILE_UNAVAILABLE", "Unable to verify Turnstile token");
	}

	await next();
});
