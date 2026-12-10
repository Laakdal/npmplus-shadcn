import type { Page } from "@playwright/test";
import { ADMIN, expect, restartApp, test } from "./fixtures";

test.use({ storageState: { cookies: [], origins: [] } });
test.setTimeout(90_000);

// NPMplus blocks an address after 10 failed sign-ins. A restart resets the count.
test.beforeEach(restartApp);
test.afterAll(restartApp);

async function submitPassword(page: Page, password: string) {
	await page.getByLabel("Email address").fill(ADMIN.email);
	await page.getByLabel("Password").fill(password);
	await page.getByRole("button", { name: "Sign in" }).click();
}

test("signs in and out", async ({ page }) => {
	await page.goto("/");
	await submitPassword(page, ADMIN.password);
	await expect(page.getByRole("button", { name: "Sign in" })).toBeHidden();
	await page.getByRole("button", { name: "Account" }).click();
	await page.getByRole("menuitem", { name: "Logout" }).click();
	await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Language" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Theme" })).toBeVisible();
});

test("wrong password shows the reason and keeps the email", async ({ page }) => {
	await page.goto("/");
	await submitPassword(page, "wrong-password");
	await expect(page.getByRole("alert")).toHaveText("Invalid email or password");
	await expect(page.getByLabel("Email address")).toHaveValue(ADMIN.email);
});

test("two-factor step can be cancelled", async ({ page }) => {
	await page.route("**/api/tokens", (route) =>
		route.request().method() === "POST"
			? route.fulfill({ json: { requires_2fa: true, challenge_token: "t" } })
			: route.continue(),
	);
	await page.goto("/");
	await submitPassword(page, ADMIN.password);
	await expect(page.getByLabel("Verification Code")).toBeVisible();
	await page.getByRole("button", { name: "Cancel" }).click();
	await expect(page.getByLabel("Password")).toBeVisible();
	await expect(page.getByLabel("Verification Code")).toBeHidden();
});

test("OIDC button appears when enabled", async ({ page }) => {
	await page.route("**/api/", async (route) => {
		const response = await route.fetch();
		await route.fulfill({ response, json: { ...(await response.json()), oidc: true, password: true } });
	});
	await page.goto("/");
	await expect(page.getByRole("button", { name: "Sign in with OIDC" })).toBeVisible();
	await expect(page.getByLabel("Password")).toBeVisible();
});

test("backend down, then recovers", async ({ page }) => {
	await page.route("**/api/", (route) => route.fulfill({ status: 502, body: "Bad Gateway" }));
	await page.goto("/");
	// The health check retries for about 30 seconds before it gives up.
	await expect(page.getByText("The API is not healthy.")).toBeVisible({ timeout: 45_000 });
	await page.unroute("**/api/");
	await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible({ timeout: 25_000 });
});
