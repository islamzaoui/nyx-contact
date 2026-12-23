import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";
import zodCompiler from "zod-compiler/vite";

export default defineConfig({
	plugins: [zodCompiler(), cloudflare()],
	server: { cors: false },
	resolve: {
		tsconfigPaths: true,
	},
});
