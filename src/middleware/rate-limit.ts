import { getConnInfo } from "@hono/cloudflare-workers";
import { baseFactory } from "@/lib/factory";
import { failure } from "@/lib/response";

export const rateLimit = baseFactory.defineMiddleware(async (c, next) => {
	const info = getConnInfo(c);
	const ip = info.remote.address;
	if (!ip) {
		return failure(c, 400, "UNABLE_TO_IDENTIFY_CLIENT", "Unable to identify client");
	}

	const result = await c.env.RATE_LIMITER.limit({
		key: ip,
	});
	if (!result.success) {
		return failure(c, 429, "RATE_LIMIT_EXCEEDED", "Rate limit exceeded");
	}

	await next();
});
