import { cors as honoCors } from "hono/cors";
import { baseFactory } from "@/lib/factory";
import { TURNSTILE_HEADER } from "@/middleware/turnstile";

export const cors = baseFactory.defineMiddleware((c, next) =>
	honoCors({
		origin: c.env.ALLOWED_ORIGINS.split(",").map((origin) => origin.trim()),
		allowMethods: ["POST"],
		allowHeaders: ["Content-Type", TURNSTILE_HEADER],
		maxAge: 86400,
	})(c, next)
);
