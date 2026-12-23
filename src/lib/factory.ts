import type { Env as HonoEnv } from "hono";
import { createFactory } from "hono/factory";

export interface AppEnv extends HonoEnv {
	Bindings: Env;
}

export const baseFactory = createFactory<AppEnv>();
