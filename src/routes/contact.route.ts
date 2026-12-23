import { describeRoute } from "hono-openapi";
import * as z from "zod/mini";
import { contactEmailAttachments, contactEmailHtml, contactEmailText } from "@/emails/contact.email";
import { baseFactory } from "@/lib/factory";
import { jsonResponse } from "@/lib/openapi";
import { failure, success } from "@/lib/response";
import { bodyLimit } from "@/middleware/body-limit";
import { rateLimit } from "@/middleware/rate-limit";
import { TURNSTILE_HEADER, turnstile } from "@/middleware/turnstile";
import { validator } from "@/middleware/validator";
import { Resend } from "@/services/resend";

const MAX_BODY_BYTES = 64 * 1024;

const singleLine = z.regex(/^\P{Cc}*$/u, "Must not contain control characters");

const contactSchema = z.object({
	name: z
		.string("Required")
		.check(z.trim(), z.minLength(1, "Required"), z.maxLength(100, "Must be at most 100 characters"), singleLine),
	email: z.email("Invalid email address").check(z.maxLength(254, "Must be at most 254 characters")),
	subject: z
		.string("Required")
		.check(z.trim(), z.minLength(1, "Required"), z.maxLength(200, "Must be at most 200 characters"), singleLine),
	message: z
		.string("Required")
		.check(z.trim(), z.minLength(1, "Required"), z.maxLength(5000, "Must be at most 5000 characters")),
});

const contactDocs = describeRoute({
	operationId: "sendContactMessage",
	tags: ["Contact"],
	summary: "Send a contact message",
	description: "Checks the form and its Turnstile token, then emails the message to the configured inbox.",
	parameters: [
		{
			name: TURNSTILE_HEADER,
			in: "header",
			required: true,
			description: "Token from the Turnstile widget. Each token works once.",
			schema: { type: "string" },
		},
	],
	responses: {
		200: jsonResponse("The email was accepted for delivery", ["MESSAGE_SENT"]),
		400: jsonResponse(
			"Invalid fields, malformed JSON, missing Turnstile token or no client IP address",
			["VALIDATION_ERROR", "BAD_REQUEST", "TURNSTILE_TOKEN_MISSING", "UNABLE_TO_IDENTIFY_CLIENT"],
			{
				issues: {
					type: "object",
					description: "Error messages by field name. Only present for `VALIDATION_ERROR`.",
					additionalProperties: { type: "array", items: { type: "string" } },
				},
			}
		),
		403: jsonResponse("The Turnstile token is invalid, expired or already used", ["TURNSTILE_VERIFICATION_FAILED"]),
		413: jsonResponse("The body is over 64 KB", ["PAYLOAD_TOO_LARGE"]),
		429: jsonResponse("Too many requests from this IP address", ["RATE_LIMIT_EXCEEDED"]),
		500: jsonResponse("Something unexpected went wrong", ["INTERNAL_ERROR"]),
		502: jsonResponse("Resend did not accept the email", ["EMAIL_SEND_FAILED"]),
		503: jsonResponse("Turnstile could not be reached or is misconfigured", ["TURNSTILE_UNAVAILABLE"]),
	},
});

export const contactRoute = baseFactory
	.createApp()
	.post(
		"/",
		contactDocs,
		rateLimit,
		bodyLimit(MAX_BODY_BYTES),
		validator("json", contactSchema),
		turnstile,
		async (c) => {
			const input = c.req.valid("json");

			const result = await new Resend(c.env.RESEND_API_KEY).emails.send({
				from: `NyxContact <${c.env.CONTACT_FROM_EMAIL}>`,
				to: c.env.CONTACT_TO_EMAIL,
				replyTo: input.email,
				subject: `[NyxContact] ${input.subject}`,
				text: contactEmailText(input),
				html: await contactEmailHtml(input),
				attachments: contactEmailAttachments,
			});

			if (result.isErr()) {
				const { error } = result;
				console.error("Failed to send contact email:", {
					message: error.message,
					...("status" in error && { status: error.status, code: error.code }),
				});
				return failure(c, 502, "EMAIL_SEND_FAILED", "Unable to send message");
			}

			return success(c, "MESSAGE_SENT", "Message sent");
		}
	);
