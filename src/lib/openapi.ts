import type { DescribeRouteOptions } from "hono-openapi";

type Response = NonNullable<DescribeRouteOptions["responses"]>[string];
type JsonSchema = Record<string, unknown>;

/** Documents a response built with `success` or `failure` */
export const jsonResponse = (
	description: string,
	codes: string[],
	fields: Record<string, JsonSchema> = {}
): Response => ({
	description,
	content: {
		"application/json": {
			schema: {
				type: "object",
				properties: {
					code: { type: "string", enum: codes },
					message: { type: "string" },
					...fields,
				},
				required: ["code", "message"],
			},
		},
	},
});
