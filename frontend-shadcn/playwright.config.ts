import { defineConfig } from "@playwright/test";
import { authFile, OURS } from "./test/e2e/fixtures";

export default defineConfig({
	testDir: "./test/e2e",
	globalSetup: "./test/e2e/global-setup.ts",
	// The tests share one NPMplus container and its data.
	workers: 1,
	forbidOnly: !!process.env.CI,
	reporter: "list",
	expect: { timeout: 10_000 },
	use: {
		channel: "chrome",
		baseURL: OURS,
		ignoreHTTPSErrors: true,
		storageState: authFile("ours"),
		screenshot: "only-on-failure",
		trace: "retain-on-failure",
	},
});
