import { Scalar } from "@scalar/hono-api-reference";
import { HTTPException } from "hono/http-exception";
import { openAPIRouteHandler } from "hono-openapi";
import { baseFactory } from "@/lib/factory";
import { failure } from "@/lib/response";
import { cors } from "@/middleware/cors";
import { contactRoute } from "@/routes/contact.route";

const app = baseFactory.createApp().use(cors).route("/contact", contactRoute);

app.get(
	"/openapi.json",
	openAPIRouteHandler(app, {
		documentation: {
			info: {
				title: "NyxContact",
				version: "1.0.0",
				description: "A small contact form API for Cloudflare Workers.",
			},
		},
	})
);

app.get(
	"/docs",
	Scalar({
		url: "/openapi.json",
		pageTitle: "NyxContact API",
		defaultHttpClient: {
			targetKey: "js",
			clientKey: "fetch",
		},
	})
);

app.notFound((c) => failure(c, 404, "NOT_FOUND", "Not found"));

app.onError((error, c) => {
	if (error instanceof HTTPException && error.status < 500) {
		return failure(c, 400, "BAD_REQUEST", error.message || "Bad request");
	}

	console.error("Unhandled error:", error);
	return failure(c, 500, "INTERNAL_ERROR", "Internal server error");
});

export default {
	fetch: app.fetch,
} satisfies ExportedHandler<Env>;
