import { bodyLimit as honoBodyLimit } from "hono/body-limit";
import { failure } from "@/lib/response";

export const bodyLimit = (maxSize: number) =>
	honoBodyLimit({
		maxSize,
		onError: (c) => failure(c, 413, "PAYLOAD_TOO_LARGE", "Request body is too large"),
	});
