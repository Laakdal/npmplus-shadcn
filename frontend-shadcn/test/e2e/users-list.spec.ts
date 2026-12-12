import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { deleteOtherUsers, me, seedUser, shieldOwnAccount } from "./users-test-helpers";

test.beforeEach(async ({ api }) => deleteOtherUsers(api));
test.afterAll(async ({ api }) => deleteOtherUsers(api));

const row = (page: Page, name: string | RegExp) => page.getByRole("row", { name });

test("shows each user's email, roles, status and date, and hides avatar and ID", async ({ page, api }) => {
	const admin = await me(api);
	await seedUser(api, { name: "Alice Example", roles: ["admin"] });
	await seedUser(api, { name: "Bob Example", is_disabled: true });
	await page.goto("/users");
	await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();
	await expect(page.getByText("Who can sign in, and what each person can see and change.")).toBeVisible();
	await expect(page.getByText("You have 3 Users")).toBeVisible();
	await expect(page.getByRole("columnheader")).toHaveText([
		"",
		"Name",
		"Email",
		"Roles",
		"Status",
		"Created",
		"Actions",
	]);
	await expect(row(page, /Alice Example/).getByRole("cell")).toContainText([
		"",
		"Alice Example",
		"alice-example@people.example.com",
		"Administrator",
		"Enabled",
	]);
	await expect(row(page, /Bob Example/).getByRole("cell")).toContainText([
		"",
		"Bob Example",
		"",
		"Standard User",
		"Disabled",
	]);
	await expect(row(page, admin.name).first()).toBeVisible();
});

test("search matches name, nickname and email, as in the original", async ({ page, api }) => {
	await seedUser(api, { name: "Alice Example", nickname: "Wonder" });
	await seedUser(api, { name: "Bob Example" });
	await page.goto("/users");
	const search = page.getByPlaceholder("Search");
	for (const term of ["ALICE", "wonder", "alice-example@people"]) {
		await search.fill(term);
		await expect(row(page, /Alice Example/)).toBeVisible();
		await expect(row(page, /Bob Example/)).toHaveCount(0);
	}
});

test("your own row can only be edited, so you can't lock yourself out", async ({ page, api }) => {
	const tried = await shieldOwnAccount(page, api);
	const admin = await me(api);
	await seedUser(api, { name: "Alice Example" });
	await page.goto("/users");
	const own = row(page, admin.email);
	await expect(own.getByRole("button", { name: "Edit" })).toBeVisible();
	await expect(own.getByRole("button", { name: "More actions" })).toHaveCount(0);
	await expect(own.getByRole("checkbox")).toHaveCount(1);

	await page.getByRole("checkbox", { name: "Select all 2 Users" }).check();
	await expect(page.getByRole("button", { name: "Disable 1" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Delete 1" })).toBeVisible();
	await page.getByRole("button", { name: "Disable 1" }).click();
	await expect(row(page, /Alice Example/)).toContainText("Disabled");
	await page.getByRole("checkbox", { name: "Select all 2 Users" }).check();
	await page.getByRole("button", { name: "Delete 1" }).click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("You have 1 User")).toBeVisible();
	expect(tried).toEqual([]);
	expect((await me(api)).is_disabled).toBe(false);
});

test("another user's menu sets a password, signs in as them, disables and deletes", async ({ page, api }) => {
	await seedUser(api, { name: "Alice Example" });
	await page.goto("/users");
	await row(page, /Alice Example/)
		.getByRole("button", { name: "More actions" })
		.click();
	await expect(page.getByRole("menuitem")).toHaveText([
		"Set Password",
		"Sign in as Alice Example",
		"Disable",
		"Delete",
	]);
	await page.getByRole("menuitem", { name: "Disable" }).click();
	await expect(page.getByText("User has been disabled")).toBeVisible();
	await expect(row(page, /Alice Example/)).toContainText("Disabled");
	const [alice] = (await (await api.get("/api/users")).json()).filter(
		(user: { name: string }) => user.name === "Alice Example",
	);
	expect(alice.is_disabled).toBe(true);

	await row(page, /Alice Example/)
		.getByRole("button", { name: "More actions" })
		.click();
	await expect(page.getByRole("menuitem", { name: "Sign in as Alice Example" })).toHaveAttribute(
		"aria-disabled",
		"true",
	);
	await page.getByRole("menuitem", { name: "Delete" }).click();
	const confirm = page.getByRole("alertdialog");
	await expect(confirm).toContainText("Alice Example");
	await expect(confirm).toContainText("alice-example@people.example.com");
	await confirm.getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("User has been deleted")).toBeVisible();
	await expect(row(page, /Alice Example/)).toHaveCount(0);
});

test("set password saves a generated password the user can sign in with", async ({ page, api, playwright }) => {
	await seedUser(api, { name: "Alice Example" });
	await page.goto("/users");
	await row(page, /Alice Example/)
		.getByRole("button", { name: "More actions" })
		.click();
	await page.getByRole("menuitem", { name: "Set Password" }).click();
	const dialog = page.getByRole("dialog", { name: "Set Password" });
	const field = dialog.getByLabel("New Password");
	await field.fill("short");
	await dialog.getByRole("button", { name: /^Save/ }).click();
	await expect(dialog).toContainText("Minimum length is 8");
	await dialog.getByRole("button", { name: "Generate random password" }).click();
	await expect(field).toHaveAttribute("type", "text");
	const password = await field.inputValue();
	expect(password).toMatch(/^[A-Za-z0-9]{12}$/);
	await dialog.getByRole("button", { name: /^Save/ }).click();
	await expect(dialog).toBeHidden();

	const fresh = await playwright.request.newContext({ baseURL: page.url(), ignoreHTTPSErrors: true });
	const signIn = await fresh.post("/api/tokens", {
		data: { identity: "alice-example@people.example.com", secret: password },
	});
	expect(signIn.ok(), await signIn.text()).toBe(true);
	await fresh.dispose();
});

test("sign in as another user switches to their account, which can't see users", async ({ page, api }) => {
	const alice = await seedUser(api, { name: "Alice Example" });
	await api.put(`/api/users/${alice.id}/permissions`, {
		data: {
			visibility: "user",
			proxy_hosts: "view",
			redirection_hosts: "hidden",
			dead_hosts: "hidden",
			streams: "hidden",
			access_lists: "hidden",
			certificates: "view",
		},
	});
	await page.goto("/users");
	await row(page, /Alice Example/)
		.getByRole("button", { name: "More actions" })
		.click();
	// Signing in as someone reloads the page; keys pressed before it has loaded would be lost.
	const reloaded = page.waitForEvent("load");
	await page.getByRole("menuitem", { name: "Sign in as Alice Example" }).click();
	await reloaded;
	const nav = page.getByRole("navigation");
	await expect(nav.getByRole("link", { name: "Proxy Hosts" })).toBeVisible();
	await expect(nav.getByRole("link", { name: "Users" })).toHaveCount(0);
	await page.keyboard.press("Control+k");
	const search = page.getByRole("dialog", { name: "Quick search" });
	await search.getByRole("combobox").fill("alice");
	await expect(search.getByRole("option")).toHaveCount(0);
	await page.keyboard.press("Escape");
	await page.goto("/users");
	await expect(page.getByRole("table")).toHaveCount(0);
	await expect(page.getByText("alice-example@people.example.com")).toHaveCount(0);
});

test("quick search finds a user by email and opens their popup", async ({ page, api }) => {
	await seedUser(api, { name: "Alice Example" });
	await page.goto("/");
	await expect(page.getByRole("button", { name: "Quick search" })).toBeVisible();
	await page.keyboard.press("Control+k");
	const search = page.getByRole("dialog", { name: "Quick search" });
	await search.getByRole("combobox").fill("alice-example@");
	await expect(search.getByRole("option", { name: /Alice Example/ })).toBeVisible();
	await page.keyboard.press("Enter");
	await expect(page.getByRole("dialog", { name: "Edit User" }).getByLabel("Full Name")).toHaveValue("Alice Example");
	await expect(page).toHaveURL(/\/users$/);
});

test("display options hide columns, remembered under the list's own key", async ({ page }) => {
	await page.goto("/users");
	await page.getByRole("button", { name: "Display options" }).click();
	await page.getByRole("menuitemcheckbox", { name: "Roles" }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("columnheader", { name: "Roles" })).toHaveCount(0);
	expect(await page.evaluate(() => localStorage.getItem("npmplus-columns-users"))).toContain("roles");
});

test("on a phone each user is a card without tick boxes", async ({ page, api }) => {
	await seedUser(api, { name: "Alice Example", roles: ["admin"] });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/users");
	const card = page.getByRole("listitem").filter({ hasText: "Alice Example" });
	await expect(card).toContainText("alice-example@people.example.com");
	await expect(card).toContainText("Administrator");
	await expect(page.getByRole("checkbox")).toHaveCount(0);
});
