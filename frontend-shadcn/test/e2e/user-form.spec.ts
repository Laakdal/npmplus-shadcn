import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { cardHeader, openCard, save } from "./proxy-host-dialog";
import { type ApiUser, deleteOtherUsers, me, seedUser, shieldOwnAccount } from "./users-test-helpers";

test.beforeEach(async ({ api }) => deleteOtherUsers(api));
test.afterAll(async ({ api }) => deleteOtherUsers(api));

const dialogOf = (page: Page) => page.getByRole("dialog", { name: /^(Add|Edit) User$/ });

async function openNew(page: Page) {
	await page.goto("/users");
	await page.getByRole("button", { name: "Add User" }).first().click();
	const dialog = dialogOf(page);
	await dialog.getByLabel("Full Name").fill("Alice Example");
	await dialog.getByLabel("Nickname").fill("Alice");
	await dialog.getByLabel("Email address").fill("alice@people.example.com");
	return dialog;
}

async function openEdit(page: Page, email: string) {
	await page.goto("/users");
	await page.getByRole("row", { name: email }).getByRole("button", { name: "Edit" }).click();
	return dialogOf(page);
}

async function stored(api: APIRequestContext, email: string): Promise<ApiUser> {
	const users: ApiUser[] = await (await api.get("/api/users?expand=permissions")).json();
	const user = users.find((candidate) => candidate.email === email);
	expect(user).toBeDefined();
	return user as ApiUser;
}

const level = (page: Page, section: string, name: string) =>
	dialogOf(page).getByRole("radiogroup", { name: section }).getByRole("radio", { name });

test("adds a user with the original's fields and no permissions card", async ({ page, api }) => {
	const dialog = await openNew(page);
	await expect(cardHeader(dialog, /^Permissions/)).toHaveCount(0);
	await openCard(dialog, "Options");
	await dialog.getByRole("switch", { name: "Administrator" }).click();
	await expect(cardHeader(dialog, /^Options/)).toContainText("1 customized");
	const sent = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/api/users"));
	await save(dialog);
	await expect(page.getByText("User has been saved")).toBeVisible();
	await expect(dialog).toBeHidden();
	expect((await sent).postDataJSON()).toEqual({
		roles: ["admin"],
		name: "Alice Example",
		nickname: "Alice",
		email: "alice@people.example.com",
		is_disabled: false,
	});
	expect(await stored(api, "alice@people.example.com")).toMatchObject({
		name: "Alice Example",
		nickname: "Alice",
		roles: ["admin"],
		is_disabled: false,
		permissions: { visibility: "all", proxy_hosts: "manage" },
	});
});

test("name, nickname and email are checked as in the original", async ({ page }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Full Name").fill("");
	await dialog.getByLabel("Nickname").fill("x".repeat(31));
	await dialog.getByLabel("Email address").fill("not-an-email");
	await save(dialog);
	await expect(dialog.getByText("This is required")).toBeVisible();
	await expect(dialog.getByText("Maximum length is 30")).toBeVisible();
	await expect(dialog.getByText("Invalid email address")).toBeVisible();
});

test("a refused new user keeps the popup, the input and the reason", async ({ page, api }) => {
	await seedUser(api, { name: "Alice Example", email: "alice@people.example.com" });
	const dialog = await openNew(page);
	await save(dialog);
	await expect(dialog).toContainText("Email address already in use - alice@people.example.com");
	await expect(dialog.getByLabel("Full Name")).toHaveValue("Alice Example");
});

test("your own popup has no roles, disabled switch or permissions, and sends neither", async ({ page, api }) => {
	const tried = await shieldOwnAccount(page, api);
	const admin = await me(api);
	const dialog = await openEdit(page, admin.email);
	await expect(dialog.getByLabel("Full Name")).toHaveValue(admin.name);
	await expect(dialog.locator("[data-slot=collapsible-trigger]")).toHaveCount(0);
	const sent = page.waitForRequest((request) => request.method() === "PUT");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await sent).postDataJSON()).toEqual({ name: admin.name, nickname: admin.nickname, email: admin.email });
	expect(tried).toEqual([`PUT /api/users/${admin.id}`]);
});

test("permissions follow the original's rules, and only changed permissions are sent", async ({ page, api }) => {
	await seedUser(api, { name: "Alice Example", email: "alice@people.example.com" });
	const calls: string[] = [];
	page.on("request", (request) => {
		if (request.method() === "PUT") calls.push(new URL(request.url()).pathname);
	});
	let dialog = await openEdit(page, "alice@people.example.com");
	await openCard(dialog, "Permissions");
	for (const section of [
		"Proxy Hosts",
		"Redirection Hosts",
		"404 Hosts",
		"Streams",
		"Access Lists",
		"Certificates",
	]) {
		await level(page, section, "Hidden").click();
	}
	await expect(cardHeader(dialog, /^Permissions/)).toContainText("6 customized");
	await level(page, "Proxy Hosts", "View Only").click();
	await expect(level(page, "Access Lists", "View Only")).toBeChecked();
	await expect(level(page, "Certificates", "View Only")).toBeChecked();
	await expect(level(page, "Access Lists", "Hidden")).toHaveAttribute("aria-disabled", "true");
	await level(page, "Item Visibility", "All Items").click();
	await save(dialog);
	await expect(dialog).toBeHidden();
	const alice = await stored(api, "alice@people.example.com");
	expect(alice.permissions).toMatchObject({
		visibility: "all",
		proxy_hosts: "view",
		redirection_hosts: "hidden",
		dead_hosts: "hidden",
		streams: "hidden",
		access_lists: "view",
		certificates: "view",
	});
	expect(calls).toEqual([`/api/users/${alice.id}`, `/api/users/${alice.id}/permissions`]);

	calls.length = 0;
	dialog = await openEdit(page, "alice@people.example.com");
	await expect(cardHeader(dialog, /^Permissions/)).toHaveAttribute("aria-expanded", "true");
	await dialog.getByLabel("Nickname").fill("Ali");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect(calls).toEqual([`/api/users/${alice.id}`]);
});

test("an administrator's permissions show only their visibility", async ({ page, api }) => {
	await seedUser(api, { name: "Alice Example", email: "alice@people.example.com" });
	const dialog = await openEdit(page, "alice@people.example.com");
	await openCard(dialog, "Options");
	await openCard(dialog, "Permissions");
	await expect(dialog.getByRole("radiogroup")).toHaveCount(7);
	await dialog.getByRole("switch", { name: "Administrator" }).click();
	await expect(dialog.getByRole("radiogroup")).toHaveCount(1);
	await expect(dialog.getByText("Administrators can see and manage everything.")).toBeVisible();
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await stored(api, "alice@people.example.com")).roles).toEqual(["admin"]);
});
