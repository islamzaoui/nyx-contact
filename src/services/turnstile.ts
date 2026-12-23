import { Result, TaggedError } from "better-result";
import ky, { type KyInstance } from "ky";

export type VerifyTokenParams = {
	token: string;
	remoteIp?: string;
};

export type TurnstileVerification = {
	challenge_ts: string;
	hostname: string;
	action?: string;
	cdata?: string;
};

type SiteverifyResponse = ({ success: true } & TurnstileVerification) | { success: false; "error-codes"?: string[] };

export class TurnstileVerificationError extends TaggedError("TurnstileVerificationError")<{
	message: string;
	codes: string[];
}> {}

export class TurnstileNetworkError extends TaggedError("TurnstileNetworkError")<{
	message: string;
	cause: unknown;
}> {}

export type TurnstileError = TurnstileVerificationError | TurnstileNetworkError;

const ENDPOINT = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export class Turnstile {
	private readonly client: KyInstance;
	private readonly secretKey: string;

	constructor(secretKey: string) {
		this.secretKey = secretKey;
		this.client = ky.create({
			throwHttpErrors: false,
			retry: 0,
		});
	}

	async verify({ token, remoteIp }: VerifyTokenParams): Promise<Result<TurnstileVerification, TurnstileError>> {
		const response = await Result.tryPromise({
			try: async () => {
				const res = await this.client.post(ENDPOINT, {
					json: { secret: this.secretKey, response: token, remoteip: remoteIp },
				});
				return res.json<SiteverifyResponse>();
			},
			catch: (cause) =>
				new TurnstileNetworkError({
					message: cause instanceof Error ? cause.message : "Request failed",
					cause,
				}),
		});

		if (response.isErr()) return Result.err(response.error);

		const body = response.value;

		if (!body.success) {
			const codes = body["error-codes"] ?? [];
			return Result.err(
				new TurnstileVerificationError({
					message: `Turnstile verification failed: ${codes.join(", ") || "unknown_error"}`,
					codes,
				})
			);
		}

		const { success: _, ...verification } = body;
		return Result.ok(verification);
	}
}
