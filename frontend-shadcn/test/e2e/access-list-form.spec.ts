import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { deleteAllAccessLists, deleteAllProxyHosts, expect, test } from "./fixtures";
import { cardHeader, choose, openCard, option, save } from "./proxy-host-dialog";

test.beforeEach(async ({ api }) => {
	await deleteAllProxyHosts(api);
	await deleteAllAccessLists(api);
});
test.afterAll(async ({ api }) => deleteAllAccessLists(api));

const dialogOf = (page: Page) => page.getByRole("dialog", { name: /^(Add|Edit) Access List$/ });

async function openNew(page: Page, name = "Family") {
	await page.goto("/access");
	await page.getByRole("button", { name: "Add Access List" }).first().click();
	const dialog = dialogOf(page);
	await dialog.getByLabel("Name", { exact: true }).fill(name);
	return dialog;
}

async function openEdit(page: Page) {
	await page.goto("/access");
	await page.getByRole("button", { name: "Edit" }).click();
	return dialogOf(page);
}

async function stored(api: APIRequestContext) {
	const lists = await (await api.get("/api/nginx/access-lists?expand=items,clients")).json();
	expect(lists).toHaveLength(1);
	return lists[0];
}

const users = (dialog: Locator) => dialog.getByRole("textbox", { name: "Username" });
const passwords = (dialog: Locator) => dialog.getByLabel("Password");
const addresses = (dialog: Locator) => dialog.getByRole("textbox", { name: "Source" });

async function seed(api: APIRequestContext, data: Record<string, unknown> = {}) {
	const response = await api.post("/api/nginx/access-lists", {
		data: {
			name: "Family",
			satisfy_any: false,
			pass_auth: false,
			items: [{ username: "family", password: "family-password" }],
			clients: [{ directive: "allow", address: "10.0.0.0/24" }],
			...data,
		},
	});
	expect(response.ok(), await response.text()).toBe(true);
}

test("a list with no users and no rules is refused before it is sent, as in the original", async ({ page, api }) => {
	const dialog = await openNew(page);
	await save(dialog);
	await expect(dialog).toContainText("Either one Authorization or one Access Rule is required");
	await expect(dialog).toBeVisible();
	expect(await (await api.get("/api/nginx/access-lists")).json()).toEqual([]);
});

test("a name is required", async ({ page }) => {
	const dialog = await openNew(page, "");
	await save(dialog);
	await expect(dialog.getByText("This is required")).toBeVisible();
});

test("adds a list with one user, its options off and no rules", async ({ page, api }) => {
	const dialog = await openNew(page);
	await openCard(dialog, "Authorizations");
	await users(dialog).fill("alice");
	await passwords(dialog).fill("alice-password");
	await expect(cardHeader(dialog, /^Authorizations/)).toContainText("1 User");
	await save(dialog);
	await expect(page.getByText("Access List has been saved")).toBeVisible();
	await expect(dialog).toBeHidden();
	expect(await stored(api)).toMatchObject({
		name: "Family",
		satisfy_any: false,
		pass_auth: false,
		items: [{ username: "alice" }],
		clients: [],
	});
});

test("a rule is saved with the last rule for all, whose directive can change", async ({ page, api }) => {
	const dialog = await openNew(page);
	await openCard(dialog, "Rules");
	await addresses(dialog).first().fill("10.0.0.0/24");
	await choose(page, dialog.getByRole("combobox", { name: "Last rule" }), "Allow");
	await expect(cardHeader(dialog, /^Rules/)).toContainText("2 Rules");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await stored(api)).clients).toMatchObject([
		{ directive: "allow", address: "10.0.0.0/24" },
		{ directive: "allow", address: "all" },
	]);
});

test("an address with the letter l is refused, as the original's pattern does", async ({ page, api }) => {
	const dialog = await openNew(page);
	await openCard(dialog, "Rules");
	await addresses(dialog).first().fill("localhost");
	await save(dialog);
	await expect(dialog.getByText("Enter an IP address or range, such as 10.0.0.0/24")).toBeVisible();
	await expect(addresses(dialog).first()).toHaveAttribute("aria-invalid", "true");
	expect(await (await api.get("/api/nginx/access-lists")).json()).toEqual([]);
});

test("the same username twice is refused before it is sent", async ({ page, api }) => {
	const dialog = await openNew(page);
	await openCard(dialog, "Authorizations");
	await users(dialog).fill("alice");
	await dialog.getByRole("button", { name: "Add" }).first().click();
	await users(dialog).nth(1).fill("alice");
	await save(dialog);
	await expect(dialog).toContainText("Authorization Usernames must be unique");
	expect(await (await api.get("/api/nginx/access-lists")).json()).toEqual([]);
});

test("satisfy any and pass auth are saved, and the Options card counts them", async ({ page, api }) => {
	const dialog = await openNew(page);
	await openCard(dialog, "Rules");
	await addresses(dialog).first().fill("10.0.0.5");
	await openCard(dialog, "Options");
	await option(dialog, "Satisfy Any").click();
	await option(dialog, "Pass Auth to Upstream").click();
	await expect(cardHeader(dialog, /^Options/)).toContainText("2 customized");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect(await stored(api)).toMatchObject({ satisfy_any: true, pass_auth: true });
});

test("editing opens the cards in use, keeps a password left blank, and adds the last rule once rules change", async ({
	page,
	api,
}) => {
	await seed(api);
	const dialog = await openEdit(page);
	await expect(cardHeader(dialog, /^Authorizations/)).toHaveAttribute("aria-expanded", "true");
	await expect(cardHeader(dialog, /^Rules/)).toHaveAttribute("aria-expanded", "true");
	await expect(cardHeader(dialog, /^Options/)).toHaveAttribute("aria-expanded", "false");
	await expect(users(dialog)).toHaveValue("family");
	await expect(passwords(dialog)).toHaveAttribute("placeholder", "••••••••");
	await addresses(dialog).first().fill("10.0.0.0/16");
	const sent = page.waitForRequest((request) => request.method() === "PUT");
	await save(dialog);
	await expect(dialog).toBeHidden();
	// A blank password tells NPMplus to keep the saved one.
	expect((await sent).postDataJSON().items).toEqual([{ username: "family", password: "" }]);
	const list = await stored(api);
	expect(list.items).toMatchObject([{ username: "family" }]);
	expect(list.clients).toMatchObject([
		{ directive: "allow", address: "10.0.0.0/16" },
		{ directive: "deny", address: "all" },
	]);
});

test("removing the only user leaves an empty row, and the list keeps its rules", async ({ page, api }) => {
	await seed(api);
	const dialog = await openEdit(page);
	await dialog.getByRole("button", { name: "Remove family" }).click();
	await expect(users(dialog)).toHaveValue("");
	await expect(cardHeader(dialog, /^Authorizations/)).not.toContainText(/\d+ Users?/);
	await save(dialog);
	await expect(dialog).toBeHidden();
	const list = await stored(api);
	expect(list.items).toEqual([]);
	expect(list.clients).toMatchObject([{ directive: "allow", address: "10.0.0.0/24" }]);
});

test("a refused new list keeps the popup, the input and the reason", async ({ page }) => {
	await page.route("**/api/nginx/access-lists", (route) =>
		route.request().method() === "POST"
			? route.fulfill({ status: 400, json: { error: { code: 400, message: "Refused by the test" } } })
			: route.fallback(),
	);
	const dialog = await openNew(page);
	await openCard(dialog, "Authorizations");
	await users(dialog).fill("alice");
	await save(dialog);
	await expect(dialog).toContainText("Refused by the test");
	await expect(dialog.getByLabel("Name", { exact: true })).toHaveValue("Family");
});
