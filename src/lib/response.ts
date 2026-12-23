import type { Context, Env, Input } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { JSONValue } from "hono/utils/types";

export function success<
	E extends Env,
	P extends string,
	I extends Input,
	C extends string,
	T extends Record<string, JSONValue> = Record<string, never>,
>(c: Context<E, P, I>, code: C, message: string, fields?: T): ReturnType<Context<E, P, I>["json"]>;

export function success<
	E extends Env,
	P extends string,
	I extends Input,
	C extends string,
	T extends Record<string, JSONValue> = Record<string, never>,
>(c: Context<E, P, I>, code: C, fields?: T): ReturnType<Context<E, P, I>["json"]>;

export function success(
	c: Context,
	code: string,
	messageOrFields?: string | Record<string, JSONValue>,
	fields: Record<string, JSONValue> = {}
) {
	if (typeof messageOrFields === "string") {
		return c.json({ code, message: messageOrFields, ...fields }, 200);
	}

	return c.json({ code, ...(messageOrFields ?? {}) }, 200);
}

export const failure = <
	E extends Env,
	P extends string,
	I extends Input,
	S extends Exclude<ContentfulStatusCode, 200>,
	C extends string,
	T extends Record<string, JSONValue> = Record<string, never>,
>(
	c: Context<E, P, I>,
	status: S,
	code: C,
	message: string,
	fields: T = {} as T
) => c.json({ code, message, ...fields }, status);
