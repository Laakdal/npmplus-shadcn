import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";
import { saveOriginal, test } from "./original";
import { openCard, save } from "./proxy-host-dialog";
import { type ApiUser, deleteOtherUsers, seedUser } from "./users-test-helpers";

const email = "alice@people.example.com";

test.beforeEach(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) await deleteOtherUsers(target);
});
test.afterAll(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) await deleteOtherUsers(target);
});

/** Alice as stored, without IDs, dates or avatar. */
async function storedAlice(api: APIRequestContext) {
	const users: ApiUser[] = await (await api.get("/api/users?expand=permissions")).json();
	const alice = users.find((user) => user.email === email);
	expect(alice).toBeDefined();
	const { name, nickname, roles, is_disabled, permissions = {} } = alice as ApiUser;
	const { id: _, created_on: __, modified_on: ___, user_id: ____, ...levels } = permissions;
	return { name, nickname, email, roles, is_disabled, permissions: levels };
}

const seedAlice = (api: APIRequestContext) => seedUser(api, { name: "Alice Example", nickname: "Alice", email });

const ourDialog = (page: Page) => page.getByRole("dialog", { name: /^(Add|Edit) User$/ });

async function openNewOurs(page: Page) {
	await page.goto("/users");
	await page.getByRole("button", { name: "Add User" }).first().click();
	const dialog = ourDialog(page);
	await dialog.getByLabel("Full Name").fill("Alice Example");
	await dialog.getByLabel("Nickname").fill("Alice");
	await dialog.getByLabel("Email address").fill(email);
	return dialog;
}

async function openEditOurs(page: Page) {
	await page.goto("/users");
	await page.getByRole("row", { name: email }).getByRole("button", { name: "Edit" }).click();
	return ourDialog(page);
}

async function saveOurs(dialog: Locator) {
	await save(dialog);
	await expect(dialog).toBeHidden();
}

async function openNewOriginal(page: Page): Promise<Locator> {
	await page.goto("/users");
	await page.getByRole("button", { name: "Add User" }).first().click();
	const modal = page.locator(".modal.show");
	await modal.locator("#name").fill("Alice Example");
	await modal.locator("#nickname").fill("Alice");
	await modal.locator("#email").fill(email);
	return modal;
}

async function openOriginalMenu(page: Page, item: "Edit" | "Permissions"): Promise<Locator> {
	await page.goto("/users");
	await page.getByRole("row", { name: email }).getByRole("button").last().click();
	await page.getByRole("link", { name: item }).click();
	return page.locator(".modal.show");
}

const originalLevel = (modal: Locator, field: string, level: string) =>
	modal.locator(`label[for="${field}-${level}"]`).click();

test("new user, untouched", async ({ page, api, originalPage, originalApi }) => {
	await saveOurs(await openNewOurs(page));
	await saveOriginal(await openNewOriginal(originalPage));
	expect(await storedAlice(api)).toEqual(await storedAlice(originalApi));
});

test("new administrator, disabled", async ({ page, api, originalPage, originalApi }) => {
	const dialog = await openNewOurs(page);
	await openCard(dialog, "Options");
	await dialog.getByRole("switch", { name: "Administrator" }).click();
	await dialog.getByRole("switch", { name: "Disabled" }).click();
	await saveOurs(dialog);

	const modal = await openNewOriginal(originalPage);
	await modal.locator("#isAdmin").check();
	await modal.locator("#isDisabled").check();
	await saveOriginal(modal);

	const ours = await storedAlice(api);
	expect(ours).toEqual(await storedAlice(originalApi));
	expect(ours).toMatchObject({ roles: ["admin"], is_disabled: true, permissions: { visibility: "all" } });
});

test("open and save unchanged", async ({ page, api, originalPage, originalApi }) => {
	for (const target of [api, originalApi]) await seedAlice(target);
	await saveOurs(await openEditOurs(page));
	await saveOriginal(await openOriginalMenu(originalPage, "Edit"));
	expect(await storedAlice(api)).toEqual(await storedAlice(originalApi));
});

test("hiding every section, then letting the user view proxy hosts", async ({
	page,
	api,
	originalPage,
	originalApi,
}) => {
	for (const target of [api, originalApi]) await seedAlice(target);
	const sections: [string, string][] = [
		["Proxy Hosts", "proxyHosts"],
		["Redirection Hosts", "redirectionHosts"],
		["404 Hosts", "deadHosts"],
		["Streams", "streams"],
		["Access Lists", "accessLists"],
		["Certificates", "certificates"],
	];

	const dialog = await openEditOurs(page);
	await openCard(dialog, "Permissions");
	const level = (section: string, name: string) =>
		dialog.getByRole("radiogroup", { name: section }).getByRole("radio", { name }).click();
	for (const [section] of sections) await level(section, "Hidden");
	await level("Proxy Hosts", "View Only");
	await level("Item Visibility", "All Items");
	await saveOurs(dialog);

	const modal = await openOriginalMenu(originalPage, "Permissions");
	for (const [, field] of sections) await originalLevel(modal, field, "hidden");
	await originalLevel(modal, "proxyHosts", "view");
	await originalLevel(modal, "visibility", "all");
	await saveOriginal(modal);

	const ours = await storedAlice(api);
	expect(ours).toEqual(await storedAlice(originalApi));
	expect(ours.permissions).toMatchObject({ proxy_hosts: "view", access_lists: "view", certificates: "view" });
});

test("making a user an administrator and renaming them", async ({ page, api, originalPage, originalApi }) => {
	for (const target of [api, originalApi]) await seedAlice(target);

	const dialog = await openEditOurs(page);
	await dialog.getByLabel("Full Name").fill("Alice Admin");
	await openCard(dialog, "Options");
	await dialog.getByRole("switch", { name: "Administrator" }).click();
	await saveOurs(dialog);

	const modal = await openOriginalMenu(originalPage, "Edit");
	await modal.locator("#name").fill("Alice Admin");
	await modal.locator("#isAdmin").check();
	await saveOriginal(modal);

	const ours = await storedAlice(api);
	expect(ours).toEqual(await storedAlice(originalApi));
	expect(ours).toMatchObject({ name: "Alice Admin", roles: ["admin"] });
});
