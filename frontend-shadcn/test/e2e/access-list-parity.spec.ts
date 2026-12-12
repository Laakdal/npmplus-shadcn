import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { deleteAllAccessLists, deleteAllProxyHosts, expect } from "./fixtures";
import { saveOriginal, test } from "./original";
import { choose, openCard, option, save } from "./proxy-host-dialog";

test.beforeEach(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) {
		await deleteAllProxyHosts(target);
		await deleteAllAccessLists(target);
	}
});
test.afterAll(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) await deleteAllAccessLists(target);
});

/** The stored list without IDs, dates or owner. Passwords are hashed, so users are compared by name. */
async function storedList(api: APIRequestContext) {
	const lists = await (await api.get("/api/nginx/access-lists?expand=items,clients")).json();
	expect(lists).toHaveLength(1);
	const { name, satisfy_any, pass_auth, items, clients } = lists[0];
	return {
		name,
		satisfy_any,
		pass_auth,
		items: items.map(({ username }: { username: string }) => username),
		clients: clients.map(
			({ directive, address }: { directive: string; address: string }) => `${directive} ${address}`,
		),
	};
}

async function seed(api: APIRequestContext) {
	const response = await api.post("/api/nginx/access-lists", {
		data: {
			name: "Family",
			satisfy_any: true,
			pass_auth: false,
			items: [{ username: "family", password: "family-password" }],
			// Saved without the last rule for all, as the API allows.
			clients: [{ directive: "allow", address: "10.0.0.0/24" }],
		},
	});
	expect(response.ok(), await response.text()).toBe(true);
}

const ourDialog = (page: Page) => page.getByRole("dialog", { name: /^(Add|Edit) Access List$/ });

async function openNewOurs(page: Page) {
	await page.goto("/access");
	await page.getByRole("button", { name: "Add Access List" }).first().click();
	const dialog = ourDialog(page);
	await dialog.getByLabel("Name", { exact: true }).fill("Family");
	return dialog;
}

async function openEditOurs(page: Page) {
	await page.goto("/access");
	await page.getByRole("button", { name: "Edit" }).click();
	return ourDialog(page);
}

async function saveOurs(dialog: Locator) {
	await save(dialog);
	await expect(dialog).toBeHidden();
}

async function openNewOriginal(page: Page): Promise<Locator> {
	await page.goto("/access");
	await page.getByRole("button", { name: "Add Access List" }).first().click();
	const modal = page.locator(".modal.show");
	await modal.locator("#name").fill("Family");
	return modal;
}

async function openEditOriginal(page: Page): Promise<Locator> {
	await page.goto("/access");
	await page
		.getByRole("row", { name: /Family/ })
		.getByRole("button")
		.last()
		.click();
	await page.getByRole("link", { name: "Edit" }).click();
	return page.locator(".modal.show");
}

const originalTab = (modal: Locator, id: "auth" | "rules") => modal.locator(`a[href="#tab-${id}"]`).click();

test("new list with a user and satisfy any", async ({ page, api, originalPage, originalApi }) => {
	const dialog = await openNewOurs(page);
	await openCard(dialog, "Authorizations");
	await dialog.getByRole("textbox", { name: "Username" }).fill("alice");
	await dialog.getByLabel("Password").fill("alice-password");
	await openCard(dialog, "Options");
	await option(dialog, "Satisfy Any").click();
	await saveOurs(dialog);

	const modal = await openNewOriginal(originalPage);
	await modal.locator("label[for=satisfyAny]").click();
	await originalTab(modal, "auth");
	await modal.locator("#tab-auth input[type=text]").fill("alice");
	await modal.locator("#tab-auth input[type=password]").fill("alice-password");
	await saveOriginal(modal);

	expect(await storedList(api)).toEqual(await storedList(originalApi));
});

test("new list with rules only, the last one allowing all", async ({ page, api, originalPage, originalApi }) => {
	const dialog = await openNewOurs(page);
	await openCard(dialog, "Rules");
	await dialog.getByRole("textbox", { name: "Source" }).first().fill("10.0.0.0/24");
	await dialog.getByRole("button", { name: "Add" }).last().click();
	await choose(page, dialog.getByRole("combobox", { name: "Access" }).nth(1), "Deny");
	await dialog.getByRole("textbox", { name: "Source" }).nth(1).fill("10.0.0.9");
	await choose(page, dialog.getByRole("combobox", { name: "Last rule" }), "Allow");
	await saveOurs(dialog);

	const modal = await openNewOriginal(originalPage);
	await originalTab(modal, "rules");
	await modal.locator('input[name="clients[0].address"]').fill("10.0.0.0/24");
	await modal.locator("#tab-rules").getByRole("button", { name: "Add" }).click();
	await modal.locator('select[name="clients[1].directive"]').selectOption("deny");
	await modal.locator('input[name="clients[1].address"]').fill("10.0.0.9");
	await modal.locator('select[name="clients[last].directive"]').selectOption("allow");
	await saveOriginal(modal);

	const ours = await storedList(api);
	expect(ours).toEqual(await storedList(originalApi));
	expect(ours.clients).toEqual(["allow 10.0.0.0/24", "deny 10.0.0.9", "allow all"]);
});

test("open and save unchanged leaves a list without the last rule as it was", async ({
	page,
	api,
	originalPage,
	originalApi,
}) => {
	for (const target of [api, originalApi]) await seed(target);
	const seeded = await storedList(api);

	await saveOurs(await openEditOurs(page));
	await saveOriginal(await openEditOriginal(originalPage));

	const ours = await storedList(api);
	expect(ours).toEqual(await storedList(originalApi));
	expect(ours).toEqual(seeded);
});

test("changing a rule adds the last rule for all", async ({ page, api, originalPage, originalApi }) => {
	for (const target of [api, originalApi]) await seed(target);

	const dialog = await openEditOurs(page);
	await dialog.getByRole("textbox", { name: "Source" }).first().fill("10.0.0.0/16");
	await saveOurs(dialog);

	const modal = await openEditOriginal(originalPage);
	await originalTab(modal, "rules");
	await modal.locator('input[name="clients[0].address"]').fill("10.0.0.0/16");
	await saveOriginal(modal);

	const ours = await storedList(api);
	expect(ours).toEqual(await storedList(originalApi));
	expect(ours.clients).toEqual(["allow 10.0.0.0/16", "deny all"]);
});

test("removing the user and turning pass auth on", async ({ page, api, originalPage, originalApi }) => {
	for (const target of [api, originalApi]) await seed(target);

	const dialog = await openEditOurs(page);
	await dialog.getByRole("button", { name: "Remove family" }).click();
	await openCard(dialog, "Options");
	await option(dialog, "Pass Auth to Upstream").click();
	await saveOurs(dialog);

	const modal = await openEditOriginal(originalPage);
	await modal.locator("label[for=passAuth]").click();
	await originalTab(modal, "auth");
	await modal.locator("#tab-auth button.btn-danger").click();
	await saveOriginal(modal);

	const ours = await storedList(api);
	expect(ours).toEqual(await storedList(originalApi));
	expect(ours).toMatchObject({ items: [], pass_auth: true });
});

test("a list with only a name is refused by both", async ({ page, api, originalPage, originalApi }) => {
	const dialog = await openNewOurs(page);
	await save(dialog);
	const message = "Either one Authorization or one Access Rule is required";
	await expect(dialog).toContainText(message);

	const modal = await openNewOriginal(originalPage);
	await modal.getByRole("button", { name: "Save" }).click();
	await expect(modal).toContainText(message);

	for (const target of [api, originalApi]) {
		expect(await (await target.get("/api/nginx/access-lists")).json()).toEqual([]);
	}
});
