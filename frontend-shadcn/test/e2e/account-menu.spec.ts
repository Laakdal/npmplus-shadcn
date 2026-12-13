import { type APIRequestContext, type Page, request } from "@playwright/test";
import { createUser, deleteUser, expect, OURS, test } from "./fixtures";
import { save } from "./proxy-host-dialog";
import { totp } from "./totp";

type User = Awaited<ReturnType<typeof createUser>>;

async function standardUser(api: APIRequestContext): Promise<User> {
	return createUser(api, {
		proxy_hosts: "hidden",
		redirection_hosts: "hidden",
		dead_hosts: "hidden",
		streams: "hidden",
		access_lists: "hidden",
		certificates: "hidden",
	});
}

async function openAccount(page: Page, item: string) {
	await page.goto("/");
	await page.getByRole("button", { name: "Account" }).click();
	await page.getByRole("menuitem", { name: item }).click();
}

async function signIn(email: string, password: string) {
	const client = await request.newContext({ baseURL: OURS, ignoreHTTPSErrors: true });
	const response = await client.post("/api/tokens", { data: { identity: email, secret: password } });
	const body = response.ok() ? await response.json() : undefined;
	await client.dispose();
	return body;
}

let user: User;
test.beforeEach(async ({ api }) => {
	user = await standardUser(api);
});
test.afterEach(async ({ api }) => deleteUser(api, user.id));

test("the account menu has the original's items, and Logout signs out", async ({ signInAs }) => {
	const page = await (await signInAs(user)).newPage();
	await page.goto("/");
	await page.getByRole("button", { name: "Account" }).click();
	const menu = page.getByRole("menu");
	await expect(menu).toContainText("Tester");
	await expect(menu).toContainText("Standard User");
	await expect(page.getByRole("menuitem")).toHaveText([
		"Edit Profile",
		"Change Password",
		"Two-Factor Auth",
		"Logout",
	]);
	await page.getByRole("menuitem", { name: "Logout" }).click();
	await expect(page.getByRole("heading", { name: "Login to your account" })).toBeVisible();
});

test("a standard user edits their own profile, which sends no roles or disabled flag", async ({ signInAs, api }) => {
	const page = await (await signInAs(user)).newPage();
	await openAccount(page, "Edit Profile");
	const dialog = page.getByRole("dialog", { name: "Edit User" });
	await expect(dialog.getByLabel("Full Name")).toHaveValue("Test User");
	await expect(dialog.locator("[data-slot=collapsible-trigger]")).toHaveCount(0);
	await dialog.getByLabel("Nickname").fill("Tess");
	const sent = page.waitForRequest((request) => request.method() === "PUT");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await sent).postDataJSON()).toEqual({ name: "Test User", nickname: "Tess", email: user.email });
	const stored = await (await api.get(`/api/users/${user.id}`)).json();
	expect(stored).toMatchObject({ nickname: "Tess", roles: [], is_disabled: false });
});

test("change password checks the confirmation and the current password, then saves", async ({ signInAs }) => {
	// NPMplus takes seconds to hash each password, and this test hashes several.
	test.slow();
	const page = await (await signInAs(user)).newPage();
	await openAccount(page, "Change Password");
	const dialog = page.getByRole("dialog", { name: "Change Password" });
	await dialog.getByLabel("Current Password").fill(user.password);
	await dialog.getByLabel("New Password").fill("new-password-789");
	await dialog.getByLabel("Confirm Password").fill("other-password-789");
	await save(dialog);
	await expect(dialog).toContainText("Passwords must match");

	await dialog.getByLabel("Current Password").fill("wrong-password-000");
	await dialog.getByLabel("Confirm Password").fill("new-password-789");
	const refused = page.waitForResponse((response) => response.request().method() === "PUT");
	await save(dialog);
	expect((await refused).ok()).toBe(false);
	await expect(dialog).toBeVisible();
	await expect(dialog.getByRole("alert")).toBeVisible();

	await dialog.getByLabel("Current Password").fill(user.password);
	const sent = page.waitForRequest((request) => request.method() === "PUT");
	await save(dialog);
	await expect(dialog).toBeHidden({ timeout: 30_000 });
	expect((await sent).postDataJSON()).toEqual({
		type: "password",
		current: user.password,
		secret: "new-password-789",
	});
	expect(await signIn(user.email, "new-password-789")).toBeTruthy();
});

test("two-factor is set up with the QR code and a code, renews backup codes, and turns off", async ({ signInAs }) => {
	const page = await (await signInAs(user)).newPage();
	await openAccount(page, "Two-Factor Auth");
	const dialog = page.getByRole("dialog", { name: "Two-Factor Authentication" });
	await expect(dialog).toContainText("Disabled");
	await dialog.getByRole("button", { name: "Enable Two-Factor Authentication" }).click();

	await expect(dialog.getByRole("img", { name: /Scan this QR code/ })).toBeVisible();
	const secret = await dialog.getByLabel("Secret Key").inputValue();
	expect(secret).toMatch(/^[A-Z2-7]+=*$/);
	await dialog.getByLabel("Enter verification code").fill("000000");
	await dialog.getByRole("button", { name: "Verify and Enable" }).click();
	await expect(dialog.getByRole("alert")).toBeVisible();
	await dialog.getByLabel("Enter verification code").fill(totp(secret));
	await dialog.getByRole("button", { name: "Verify and Enable" }).click();

	const codes = dialog.getByRole("listitem");
	await expect(codes.first()).toBeVisible();
	const backupCodes = await codes.allTextContents();
	expect(backupCodes.every((code) => /^[0-9a-f]{8}$/i.test(code))).toBe(true);
	await dialog.getByRole("button", { name: "I have saved my backup codes" }).click();
	await expect(dialog).toContainText("Enabled");
	await expect(dialog).toContainText(`Backup codes remaining: ${backupCodes.length}`);
	expect(await signIn(user.email, user.password)).toMatchObject({ requires_2fa: true });

	await dialog.getByRole("button", { name: "Regenerate Backup Codes" }).click();
	await dialog.getByLabel("Enter verification code").fill(totp(secret));
	await dialog.getByRole("button", { name: "Regenerate", exact: true }).click();
	await expect(codes.first()).toBeVisible();
	expect(await codes.allTextContents()).not.toEqual(backupCodes);
	await dialog.getByRole("button", { name: "I have saved my backup codes" }).click();

	await dialog.getByRole("button", { name: "Disable Two-Factor Authentication" }).click();
	await expect(dialog).toContainText("Disabling two-factor authentication will make your account less secure.");
	await dialog.getByLabel("Enter verification code to disable").fill(totp(secret));
	await dialog.getByRole("button", { name: "Disable 2FA" }).click();
	await expect(dialog).toContainText("Disabled");
	expect(await signIn(user.email, user.password)).not.toHaveProperty("requires_2fa");
});

test("a profile picture that fails to load falls back to the default one", async ({ page }) => {
	await page.route(/\/api\/users\/me(\?|$)/, async (route) => {
		const response = await route.fetch();
		return route.fulfill({
			response,
			json: { ...(await response.json()), avatar: "/images/gravatar/missing.png" },
		});
	});
	const me = page.waitForResponse(/\/api\/users\/me(\?|$)/);
	await page.goto("/");
	await me;
	const picture = page.getByRole("button", { name: "Account" }).locator("img");
	await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.complete)).toBe(true);
	await expect(picture).toHaveAttribute("src", "/images/default-avatar.jpg");
	await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});
