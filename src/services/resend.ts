import { Result, TaggedError } from "better-result";
import ky, { type KyInstance } from "ky";

export type EmailAttachment = {
	filename: string;
	/** Base64-encoded */
	content: string;
	/** Lets the HTML body show the file inline as `cid:<contentId>` */
	contentId?: string;
};

export type SendEmailParams = {
	from: string;
	to: string | string[];
	replyTo?: string;
	subject: string;
	text: string;
	html?: string;
	attachments?: EmailAttachment[];
};

export class ResendApiError extends TaggedError("ResendApiError")<{
	message: string;
	status: number;
	code: string;
}> {}

export class ResendNetworkError extends TaggedError("ResendNetworkError")<{
	message: string;
	cause: unknown;
}> {}

export type ResendError = ResendApiError | ResendNetworkError;

const ENDPOINT = "https://api.resend.com/emails";

export class Resend {
	private readonly client: KyInstance;

	constructor(apiKey: string) {
		this.client = ky.create({
			headers: { Authorization: `Bearer ${apiKey}` },
			throwHttpErrors: false,
			retry: 0,
		});
	}

	readonly emails = {
		send: async ({
			replyTo,
			attachments,
			...params
		}: SendEmailParams): Promise<Result<{ id: string }, ResendError>> => {
			const response = await Result.tryPromise({
				try: () =>
					this.client.post(ENDPOINT, {
						json: {
							...params,
							reply_to: replyTo,
							attachments: attachments?.map(({ contentId, ...file }) => ({ ...file, content_id: contentId })),
						},
					}),
				catch: (cause) =>
					new ResendNetworkError({
						message: cause instanceof Error ? cause.message : "Request failed",
						cause,
					}),
			});

			if (response.isErr()) return Result.err(response.error);

			const res = response.value;

			if (res.ok) {
				return Result.tryPromise({
					try: () => res.json<{ id: string }>(),
					catch: (cause) =>
						new ResendNetworkError({
							message: "Invalid response body",
							cause,
						}),
				});
			}

			const error = await res.json<{ name?: string; message?: string }>().catch(() => null);

			return Result.err(
				new ResendApiError({
					message: error?.message ?? res.statusText,
					status: res.status,
					code: error?.name ?? "unknown_error",
				})
			);
		},
	};
}
