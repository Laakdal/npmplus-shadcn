import { type Locator, request } from "@playwright/test";
import { ADMIN, createSession, expect, isSetUp, ORIGINAL, OURS, test } from "./fixtures";

/** These run only against fresh containers that have no users, as on a first install. */
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeAll(async () => {
	test.skip(
		(await isSetUp(OURS)) || (await isSetUp(ORIGINAL)),
		"needs containers without users, started with no INITIAL_ADMIN_EMAIL",
	);
});

async function storedAdmin(origin: string) {
	const client = await request.newContext({
		baseURL: origin,
		ignoreHTTPSErrors: true,
		storageState: await createSession(origin, ADMIN),
	});
	const { name, nickname, email, roles, is_disabled, permissions } = await (
		await client.get("/api/users/me?expand=permissions")
	).json();
	await client.dispose();
	const { id: _, created_on: __, modified_on: ___, user_id: ____, ...levels } = permissions;
	return { name, nickname, email, roles, is_disabled, permissions: levels };
}

async function fill(form: Locator, password: string) {
	await form.getByLabel("Full Name").fill("Admin Example");
	await form.getByLabel("Email address").fill(ADMIN.email);
	await form.getByLabel("New Password").fill(password);
}

test("first run creates the admin as the original does, and signs in", async ({ page, browser }) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { name: "Welcome!" })).toBeVisible();
	await expect(page.getByText("Get started by creating your admin account.")).toBeVisible();
	await fill(page.locator("form"), "short");
	await page.getByRole("button", { name: "Save" }).click();
	await expect(page.getByText("Minimum length is 8")).toBeVisible();
	await page.getByLabel("New Password").fill(ADMIN.password);
	const sent = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/api/users"));
	await page.getByRole("button", { name: "Save" }).click();
	expect((await sent).postDataJSON()).toEqual({
		name: "Admin Example",
		email: ADMIN.email,
		nickname: "Admin",
		auth: { type: "password", secret: ADMIN.password },
	});
	await expect(page.getByRole("navigation").getByRole("link", { name: "Users" })).toBeVisible();

	const original = await (await browser.newContext({ baseURL: ORIGINAL, ignoreHTTPSErrors: true })).newPage();
	await original.goto("/");
	await original.locator("#name").fill("Admin Example");
	await original.locator("#email").fill(ADMIN.email);
	await original.locator("#password").fill(ADMIN.password);
	await original.getByRole("button", { name: "Save" }).click();
	await expect(original.getByRole("link", { name: "Users" }).first()).toBeVisible();
	await original.context().close();

	const ours = await storedAdmin(OURS);
	expect(ours).toEqual(await storedAdmin(ORIGINAL));
	expect(ours).toMatchObject({ nickname: "Admin", roles: ["admin"], is_disabled: false });
});
