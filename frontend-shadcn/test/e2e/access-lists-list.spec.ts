import type { APIRequestContext, Page } from "@playwright/test";
import { createUser, deleteAllAccessLists, deleteAllProxyHosts, deleteUser, expect, test } from "./fixtures";

test.beforeEach(async ({ api }) => {
	// A proxy host left by another spec may use a list, and NPMplus then keeps it.
	await deleteAllProxyHosts(api);
	await deleteAllAccessLists(api);
});
test.afterAll(async ({ api }) => deleteAllAccessLists(api));

const family = {
	name: "Family",
	satisfy_any: true,
	pass_auth: false,
	items: [{ username: "family", password: "family-password" }],
	clients: [
		{ directive: "allow", address: "10.0.0.0/24" },
		{ directive: "deny", address: "all" },
	],
};

async function seed(api: APIRequestContext, data: Record<string, unknown> = {}) {
	const response = await api.post("/api/nginx/access-lists", { data: { ...family, ...data } });
	expect(response.ok(), await response.text()).toBe(true);
	return response.json();
}

const listCalls = (page: Page) => {
	const calls: string[] = [];
	page.on("request", (request) => {
		const { pathname } = new URL(request.url());
		if (request.method() !== "GET" && pathname.startsWith("/api/nginx/access-lists")) {
			calls.push(`${request.method()} ${pathname}`);
		}
	});
	return calls;
};

test("shows each list's users, rules, satisfy and proxy hosts, and hides owner and ID", async ({ page, api }) => {
	await seed(api);
	await page.goto("/access");
	await expect(page.getByRole("heading", { name: "Access Lists" })).toBeVisible();
	await expect(page.getByText("Ask visitors for a password, or let in only some addresses.")).toBeVisible();
	await expect(page.getByText("You have 1 Access List")).toBeVisible();
	await expect(page.getByRole("columnheader")).toHaveText([
		"",
		"Name",
		"Authorization",
		"Access",
		"Satisfy",
		"Proxy Hosts",
		"Created",
		"Actions",
	]);
	const row = page.getByRole("row", { name: /Family/ });
	await expect(row.getByRole("cell")).toContainText(["", "Family", "1 User", "2 Rules", "Any", "0 Proxy Hosts"]);
});

test("search matches the name only, as in the original", async ({ page, api }) => {
	await seed(api);
	await seed(api, { name: "Office", items: [{ username: "office", password: "office-password" }] });
	await page.goto("/access");
	const search = page.getByPlaceholder("Search");
	await search.fill("OFF");
	await expect(page.getByRole("row", { name: /Office/ })).toBeVisible();
	await expect(page.getByRole("row", { name: /Family/ })).toHaveCount(0);
	await search.fill("family-password");
	await expect(page.getByText("No results found")).toBeVisible();
});

test("the row menu only deletes, and the delete popup names the list and its counts", async ({ page, api }) => {
	await seed(api);
	await page.goto("/access");
	const row = page.getByRole("row", { name: /Family/ });
	await row.getByRole("button", { name: "More actions" }).click();
	await expect(page.getByRole("menuitem")).toHaveText(["Delete"]);
	await page.getByRole("menuitem", { name: "Delete" }).click();
	const confirm = page.getByRole("alertdialog");
	await expect(confirm).toContainText("Family");
	await expect(confirm).toContainText("1 user, 2 rules");
	await confirm.getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("Access List has been deleted")).toBeVisible();
	await expect(row).toHaveCount(0);
	expect(await (await api.get("/api/nginx/access-lists")).json()).toEqual([]);
});

test("ticked lists can only be deleted together, one call each", async ({ page, api }) => {
	const first = await seed(api);
	const second = await seed(api, { name: "Office" });
	const calls = listCalls(page);
	await page.goto("/access");
	await page.getByRole("checkbox", { name: "Select all 2 Access Lists" }).check();
	await expect(page.getByRole("button", { name: /^(Enable|Disable)/ })).toHaveCount(0);
	await page.getByRole("button", { name: "Delete 2" }).click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("There are no Access Lists")).toBeVisible();
	expect(calls.sort()).toEqual(
		[`DELETE /api/nginx/access-lists/${first.id}`, `DELETE /api/nginx/access-lists/${second.id}`].sort(),
	);
});

test("empty list offers to add one, and Add opens an empty popup", async ({ page }) => {
	await page.goto("/access");
	await expect(page.getByText("There are no Access Lists")).toBeVisible();
	await page.getByRole("button", { name: "Add Access List" }).first().click();
	const dialog = page.getByRole("dialog", { name: "Add Access List" });
	await expect(dialog.getByLabel("Name", { exact: true })).toHaveValue("");
});

test("view-only user can open a list but not change anything", async ({ api, signInAs }) => {
	await seed(api);
	const user = await createUser(api, { access_lists: "view" });
	try {
		const page = await (await signInAs(user)).newPage();
		await page.goto("/access");
		await expect(page.getByRole("row", { name: /Family/ })).toBeVisible();
		for (const name of ["Add Access List", "More actions"]) {
			await expect(page.getByRole("button", { name })).toBeHidden();
		}
		await expect(page.getByRole("checkbox")).toHaveCount(0);
		await page.getByRole("button", { name: "Edit" }).click();
		const dialog = page.getByRole("dialog", { name: "Edit Access List" });
		await expect(dialog.getByLabel("Name", { exact: true })).toHaveValue("Family");
		await expect(dialog.getByRole("button", { name: "Save" })).toBeHidden();
	} finally {
		await deleteUser(api, user.id);
	}
});

test("display options hide columns, remembered under the list's own key", async ({ page, api }) => {
	await seed(api);
	await page.goto("/access");
	await page.getByRole("button", { name: "Display options" }).click();
	await page.getByRole("menuitemcheckbox", { name: "Satisfy" }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("columnheader", { name: "Satisfy" })).toHaveCount(0);
	expect(await page.evaluate(() => localStorage.getItem("npmplus-columns-access-lists"))).toContain("satisfyAny");
});

test("quick search finds a list by name and opens its popup", async ({ page, api }) => {
	await seed(api);
	await page.goto("/");
	await expect(page.getByRole("button", { name: "Quick search" })).toBeVisible();
	await page.keyboard.press("Control+k");
	const search = page.getByRole("dialog", { name: "Quick search" });
	await search.getByRole("combobox").fill("famil");
	await expect(search.getByRole("option", { name: "Family" })).toBeVisible();
	await page.keyboard.press("Enter");
	await expect(
		page.getByRole("dialog", { name: "Edit Access List" }).getByLabel("Name", { exact: true }),
	).toHaveValue("Family");
	await expect(page).toHaveURL(/\/access$/);
});

test("on a phone each list is a card without tick boxes", async ({ page, api }) => {
	await seed(api);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/access");
	const card = page.getByRole("listitem").filter({ hasText: "Family" });
	await expect(card).toContainText("1 User");
	await expect(card).toContainText("2 Rules");
	await expect(page.getByRole("checkbox")).toHaveCount(0);
});
