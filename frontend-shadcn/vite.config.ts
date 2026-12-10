import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
	plugins: [react(), tailwindcss()],
	define: {
		global: "globalThis",
	},
	resolve: {
		tsconfigPaths: true,
	},
	build: {
		// NPMplus's security policy blocks data: fonts, so every asset stays a file.
		assetsInlineLimit: 0,
		rolldownOptions: {
			input: ["index.html", "check.html"],
		},
	},
	assetsInclude: ["**/*.md"],
	test: {
		environment: "happy-dom",
		setupFiles: ["./vitest-setup.js"],
		include: ["src/**/*.test.{ts,tsx}"],
	},
});
