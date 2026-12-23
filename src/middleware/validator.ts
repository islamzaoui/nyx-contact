import { flattenErrors } from "@hono/standard-validator";
import type { StandardSchemaV1 } from "@standard-schema/spec";
import type { ValidationTargets } from "hono";
import { validator as openApiValidator } from "hono-openapi";
import { failure } from "@/lib/response";

export const validator = <T extends StandardSchemaV1, Target extends keyof ValidationTargets>(
	target: Target,
	schema: T
) =>
	openApiValidator(target, schema, (result, c) => {
		if (!result.success) {
			return failure(c, 400, "VALIDATION_ERROR", "Invalid request data", {
				issues: flattenErrors(result.error).fieldErrors,
			});
		}
	});
