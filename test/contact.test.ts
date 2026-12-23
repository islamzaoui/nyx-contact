/// <reference types="bun" />

import { afterEach, beforeEach, expect, test } from "bun:test";
import worker from "@/index";

const ORIGIN = "https://site.example";
const valid = { name: "Ann", email: "ann@example.com", subject: "Hi", message: "Hello" };

const realFetch = globalThis.fetch;
let calls: { url: string; body: Record<string, string> }[] = [];
let turnstileResponse: object;
let resendStatus: number;
let rateLimited: boolean;

const env = {
	RATE_LIMITER: { limit: async () => ({ success: !rateLimited }) },
	ALLOWED_ORIGINS: `https://other.example, ${ORIGIN}`,
	TURNSTILE_SECRET_KEY: "secret",
	RESEND_API_KEY: "key",
	CONTACT_FROM_EMAIL: "from@example.com",
	CONTACT_TO_EMAIL: "to@example.com",
} as unknown as Env;

beforeEach(() => {
	calls = [];
	turnstileResponse = { success: true };
	resendStatus = 200;
	rateLimited = false;
	globalThis.fetch = (async (input: string | Request, init?: RequestInit) => {
		const request = new Request(input as string, init);
		calls.push({ url: request.url, body: (await request.json()) as Record<string, string> });
		if (request.url.includes("siteverify")) return Response.json(turnstileResponse);
		return Response.json({ id: "1" }, { status: resendStatus });
	}) as typeof fetch;
});

afterEach(() => {
	globalThis.fetch = realFetch;
});

const request = async (path: string, init: RequestInit = {}) => {
	const headers = { Origin: ORIGIN, "cf-connecting-ip": "192.0.2.1", ...(init.headers as Record<string, string>) };
	const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
	const res = await worker.fetch(new Request(`https://api.example${path}`, { ...init, headers }), env, ctx);
	const text = await res.text();
	return { res, body: text ? JSON.parse(text) : null };
};

const submit = (body: unknown, headers: Record<string, string> = {}) =>
	request("/contact", {
		method: "POST",
		body: typeof body === "string" ? body : JSON.stringify(body),
		headers: {
			"Content-Type": "application/json",
			"cf-turnstile-response": "token",
			...headers,
		},
	});

test("sends the email with a fixed sender name", async () => {
	const { res } = await submit({ ...valid, name: 'Bob <ceo@corp.example>, "x' });
	expect(res.status).toBe(200);
	expect(calls).toHaveLength(2);
	expect(calls[1]?.body).toMatchObject({
		from: "NyxContact <from@example.com>",
		reply_to: valid.email,
		text: 'From: Bob <ceo@corp.example>, "x <ann@example.com>\n\nHello',
		attachments: [{ filename: "nyx-contact.png", content_id: "nyx-contact-logo" }],
	});
	expect(calls[1]?.body.html).toContain('src="cid:nyx-contact-logo"');
});

test("answers preflights, even when rate limited", async () => {
	rateLimited = true;
	const { res } = await request("/contact", {
		method: "OPTIONS",
		headers: { "Access-Control-Request-Method": "POST" },
	});
	expect(res.status).toBe(204);
	expect(res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
	expect(res.headers.get("Access-Control-Allow-Headers")).toContain("cf-turnstile-response");
});

test("does not allow unknown origins", async () => {
	const { res } = await submit(valid, { Origin: "https://evil.example" });
	expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
});

test.each([
	["name", " ", "Required"],
	["name", "A\r\nBcc: x@example.com", "Must not contain control characters"],
	["subject", "a\nb", "Must not contain control characters"],
	["message", " \n ", "Required"],
	["message", "x".repeat(5001), "Must be at most 5000 characters"],
	["email", "nope", "Invalid email address"],
	["email", undefined, "Invalid email address"],
])("rejects invalid %s %j without spending the Turnstile token", async (field, value, message) => {
	const { res, body } = await submit({ ...valid, [field]: value });
	expect(res.status).toBe(400);
	expect(body.issues).toEqual({ [field]: [message] });
	expect(calls).toHaveLength(0);
});

test("returns JSON with CORS headers for errors", async () => {
	const malformed = await submit("{");
	expect(malformed.res.status).toBe(400);
	expect(malformed.body.code).toBe("BAD_REQUEST");
	expect(malformed.res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);

	const missing = await request("/nope");
	expect(missing.res.status).toBe(404);
	expect(missing.body.code).toBe("NOT_FOUND");

	const large = await submit({ ...valid, message: "x".repeat(70_000) });
	expect(large.res.status).toBe(413);

	rateLimited = true;
	const limited = await submit(valid);
	expect(limited.res.status).toBe(429);
	expect(limited.res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
});

test("serves the OpenAPI document and its reference page", async () => {
	const { res, body } = await request("/openapi.json");
	expect(res.status).toBe(200);
	expect(Object.keys(body.paths)).toEqual(["/contact"]);

	const { post } = body.paths["/contact"];
	expect(post.parameters).toMatchObject([{ name: "cf-turnstile-response", in: "header", required: true }]);
	expect(post.requestBody.content["application/json"].schema).toMatchObject({
		required: ["name", "email", "subject", "message"],
		properties: { name: { maxLength: 100 }, email: { format: "email", maxLength: 254 } },
	});
	expect(Object.keys(post.responses)).toEqual(["200", "400", "403", "413", "429", "500", "502", "503"]);
	expect(post.responses["400"].content["application/json"].schema.properties.code.enum).toContain("VALIDATION_ERROR");

	const docs = await worker.fetch(new Request("https://api.example/docs"), env, {} as ExecutionContext);
	expect(docs.status).toBe(200);
	expect(docs.headers.get("Content-Type")).toStartWith("text/html");
	expect(await docs.text()).toContain("/openapi.json");
});

test("maps upstream failures", async () => {
	resendStatus = 422;
	expect((await submit(valid)).res.status).toBe(502);
	turnstileResponse = { success: false, "error-codes": ["timeout-or-duplicate"] };
	expect((await submit(valid)).res.status).toBe(403);
	turnstileResponse = { success: false, "error-codes": ["invalid-input-secret"] };
	expect((await submit(valid)).res.status).toBe(503);
});

test("escapes visitor input in the HTML email and keeps line breaks", async () => {
	await submit({
		name: "<b>Bob</b>",
		email: "a+b@example.com",
		subject: '"><img src=x>',
		message: "one\n<script>alert(1)</script>\r\n\r\ntwo",
	});
	const html = calls[1]?.body.html ?? "";
	expect(html).toStartWith("<!DOCTYPE html>");
	expect(html).toContain("&lt;b&gt;Bob&lt;/b&gt;");
	expect(html).toContain("one<br>&lt;script&gt;alert(1)&lt;/script&gt;<br><br>two");
	expect(html).toContain('href="mailto:a%2Bb@example.com?subject=Re%3A%20%22%3E%3Cimg%20src%3Dx%3E"');
	expect(html).not.toMatch(/<script|<img src=x|<b>/);
});
