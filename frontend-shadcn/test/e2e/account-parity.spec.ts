import { type APIRequestContext, type Browser, type Locator, type Page, request } from "@playwright/test";
import { createSession, createUser, deleteUser, expect, ORIGINAL, OURS } from "./fixtures";
import { saveOriginal, test } from "./original";
import { save } from "./proxy-host-dialog";
import { totp } from "./totp";

type User = Awaited<ReturnType<typeof createUser>>;
const hidden = {
	proxy_hosts: "hidden",
	redirection_hosts: "hidden",
	dead_hosts: "hidden",
	streams: "hidden",
	access_lists: "hidden",
	certificates: "hidden",
} as const;

let ours: User;
let original: User;
test.beforeEach(async ({ api, originalApi }) => {
	ours = await createUser(api, hidden);
	original = await createUser(originalApi, hidden);
});
test.afterEach(async ({ api, originalApi }) => {
	await deleteUser(api, ours.id);
	await deleteUser(originalApi, original.id);
});

/** A page signed in as the test user on one UI. */
async function pageAs(browser: Browser, origin: string, user: User): Promise<Page> {
	const context = await browser.newContext({
		baseURL: origin,
		ignoreHTTPSErrors: true,
		storageState: await createSession(origin, user),
	});
	return context.newPage();
}

async function openOurs(page: Page, item: string) {
	await page.goto("/");
	await page.getByRole("button", { name: "Account" }).click();
	await page.getByRole("menuitem", { name: item }).click();
}

async function openOriginal(page: Page, item: string): Promise<Locator> {
	await page.goto("/");
	await page.getByRole("link", { name: "Open user menu" }).click();
	await page.getByRole("link", { name: item }).click();
	return page.locator(".modal.show");
}

/** The user as stored, without IDs, dates or avatar; the email differs, as each container has its own user. */
async function stored(api: APIRequestContext, id: number) {
	const { name, nickname, roles, is_disabled } = await (await api.get(`/api/users/${id}`)).json();
	return { name, nickname, roles, is_disabled };
}

async function signsIn(origin: string, user: User, password: string) {
	const client = await request.newContext({ baseURL: origin, ignoreHTTPSErrors: true });
	const response = await client.post("/api/tokens", { data: { identity: user.email, secret: password } });
	await client.dispose();
	return response.ok();
}

test("edit profile", async ({ browser, api, originalApi }) => {
	const page = await pageAs(browser, OURS, ours);
	await openOurs(page, "Edit Profile");
	const dialog = page.getByRole("dialog", { name: "Edit User" });
	await dialog.getByLabel("Full Name").fill("Tess Example");
	await dialog.getByLabel("Nickname").fill("Tess");
	await save(dialog);
	await expect(dialog).toBeHidden();

	const originalPage = await pageAs(browser, ORIGINAL, original);
	const modal = await openOriginal(originalPage, "Edit Profile");
	await modal.locator("#name").fill("Tess Example");
	await modal.locator("#nickname").fill("Tess");
	await saveOriginal(modal);

	expect(await stored(api, ours.id)).toEqual(await stored(originalApi, original.id));
	await page.context().close();
	await originalPage.context().close();
});

test("change password", async ({ browser }) => {
	// NPMplus takes seconds to hash each password, and this test hashes several.
	test.slow();
	const page = await pageAs(browser, OURS, ours);
	await openOurs(page, "Change Password");
	const dialog = page.getByRole("dialog", { name: "Change Password" });
	await dialog.getByLabel("Current Password").fill(ours.password);
	await dialog.getByLabel("New Password").fill("new-password-789");
	await dialog.getByLabel("Confirm Password").fill("new-password-789");
	await save(dialog);
	await expect(dialog).toBeHidden({ timeout: 30_000 });

	const originalPage = await pageAs(browser, ORIGINAL, original);
	const modal = await openOriginal(originalPage, "Change Password");
	await modal.locator("#current").fill(original.password);
	await modal.locator("#new").fill("new-password-789");
	await modal.locator("#confirm").fill("new-password-789");
	await modal.getByRole("button", { name: "Save" }).click();
	await expect(modal).toBeHidden({ timeout: 30_000 });

	for (const [origin, user] of [
		[OURS, ours],
		[ORIGINAL, original],
	] as const) {
		expect(await signsIn(origin, user, "new-password-789")).toBe(true);
		expect(await signsIn(origin, user, user.password)).toBe(false);
	}
	await page.context().close();
	await originalPage.context().close();
});

test("two-factor set up in both", async ({ browser, api, originalApi }) => {
	const page = await pageAs(browser, OURS, ours);
	await openOurs(page, "Two-Factor Auth");
	const dialog = page.getByRole("dialog", { name: "Two-Factor Authentication" });
	await dialog.getByRole("button", { name: "Enable Two-Factor Authentication" }).click();
	await dialog.getByLabel("Enter verification code").fill(totp(await dialog.getByLabel("Secret Key").inputValue()));
	await dialog.getByRole("button", { name: "Verify and Enable" }).click();
	await dialog.getByRole("button", { name: "I have saved my backup codes" }).click();

	const originalPage = await pageAs(browser, ORIGINAL, original);
	const modal = await openOriginal(originalPage, "Two-Factor Auth");
	await modal.getByRole("button", { name: "Enable Two-Factor Authentication" }).click();
	const secret = await modal.locator("input.font-monospace").inputValue();
	await modal.getByPlaceholder("000000").fill(totp(secret));
	await modal.getByRole("button", { name: "Verify and Enable" }).click();
	await modal.getByRole("button", { name: "I have saved my backup codes" }).click();

	const status = async (apiContext: APIRequestContext, id: number) =>
		(await apiContext.get(`/api/users/${id}/2fa`)).json();
	const oursStatus = await status(api, ours.id);
	expect(oursStatus).toEqual(await status(originalApi, original.id));
	expect(oursStatus).toMatchObject({ enabled: true });
	await page.context().close();
	await originalPage.context().close();
});
