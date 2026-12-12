import type { Page } from "@playwright/test";
import {
	createRedirectionHost,
	createUser,
	deleteAllRedirectionHosts,
	deleteUser,
	expect,
	listRedirectionHosts,
	test,
} from "./fixtures";

test.beforeEach(async ({ api }) => deleteAllRedirectionHosts(api));
test.afterAll(async ({ api }) => deleteAllRedirectionHosts(api));

const rows = (page: Page) => page.getByRole("row", { name: /old\.example\.com/ });

function watchChanges(page: Page) {
	const calls: string[] = [];
	page.on("request", (request) => {
		const { pathname } = new URL(request.url());
		if (request.method() !== "GET" && pathname.startsWith("/api/nginx/redirection-hosts/")) {
			calls.push(`${request.method()} ${pathname}`);
		}
	});
	return calls;
}

test("shows a host with its code, scheme and destination, and hides owner and ID", async ({ page, api }) => {
	await createRedirectionHost(api);
	await page.goto("/nginx/redirection");
	await expect(page.getByRole("heading", { name: "Redirection Hosts" })).toBeVisible();
	await expect(page.getByText("Send visitors from your domains on to another address.")).toBeVisible();
	await expect(page.getByText("You have 1 Redirection Host")).toBeVisible();
	await expect(page.getByRole("columnheader")).toHaveText([
		"",
		"Source",
		"HTTP Code",
		"Scheme",
		"Destination",
		"TLS",
		"Status",
		"Created",
		"Actions",
	]);
	const row = page.getByRole("row", { name: /app\.old\.example\.com/ });
	await expect(row.getByRole("cell")).toContainText(["", "app.old.example.com", "301", "https", "new.example.com"]);
	await expect(row).toContainText("No TLS");
	await expect(row).toContainText("Online");
	await expect(page.getByText("Showing 1-1 of 1")).toBeVisible();
});

test("$scheme shows as keep, and auto, which nginx can't follow, shows as it is", async ({ page, api }) => {
	await createRedirectionHost(api, { domain_names: ["a.old.example.com"], forward_scheme: "auto" });
	await createRedirectionHost(api, { domain_names: ["b.old.example.com"], forward_scheme: "$scheme" });
	await page.goto("/nginx/redirection");
	await expect(
		page.getByRole("row", { name: /a\.old\.example\.com/ }).getByRole("cell", { name: "auto", exact: true }),
	).toBeVisible();
	await expect(
		page.getByRole("row", { name: /b\.old\.example\.com/ }).getByRole("cell", { name: "keep", exact: true }),
	).toBeVisible();
});

test("search matches domain, destination and group", async ({ page, api }) => {
	await createRedirectionHost(api, { domain_names: ["a.old.example.com"], forward_domain_name: "first.example.com" });
	await createRedirectionHost(api, {
		domain_names: ["b.old.example.com"],
		forward_domain_name: "second.example.com",
		meta: { directory: "Media" },
	});
	await page.goto("/nginx/redirection");
	await expect(rows(page)).toHaveCount(2);
	for (const [search, match] of [
		["B.OLD", "b.old.example.com"],
		["first.example", "a.old.example.com"],
		["media", "b.old.example.com"],
	]) {
		await page.getByRole("searchbox", { name: "Search" }).fill(search);
		await expect(rows(page)).toHaveCount(1);
		await expect(rows(page)).toContainText(match);
	}
	await page.getByRole("searchbox", { name: "Search" }).fill("301");
	await expect(page.getByText("No results found")).toBeVisible();
});

test("groups by group, with ungrouped hosts last", async ({ page, api }) => {
	await createRedirectionHost(api, { domain_names: ["a.old.example.com"] });
	await createRedirectionHost(api, { domain_names: ["b.old.example.com"], meta: { directory: "Media" } });
	await page.goto("/nginx/redirection");
	await expect(page.getByRole("rowheader")).toHaveText(["Media", "No group"]);
	await expect(rows(page)).toContainText(["b.old.example.com", "a.old.example.com"]);
});

test("disable and enable from the row menu", async ({ page, api }) => {
	await createRedirectionHost(api);
	await page.goto("/nginx/redirection");
	for (const [action, status, enabled, message] of [
		["Disable", "Disabled", false, "Redirection Host has been disabled"],
		["Enable", "Online", true, "Redirection Host has been enabled"],
	] as const) {
		await page.getByRole("button", { name: "More actions" }).click();
		await page.getByRole("menuitem", { name: action }).click();
		await expect(rows(page)).toContainText(status);
		await expect(page.getByText(message, { exact: true })).toBeVisible();
		expect((await listRedirectionHosts(api))[0].enabled).toBe(enabled);
	}
});

test("the row menu has no Clone, as in the original", async ({ page, api }) => {
	await createRedirectionHost(api);
	await page.goto("/nginx/redirection");
	await page.getByRole("button", { name: "More actions" }).click();
	await expect(page.getByRole("menuitem")).toHaveText(["Disable", "Delete"]);
});

test("delete names the host and where it sends visitors, then removes it", async ({ page, api }) => {
	await createRedirectionHost(api);
	await page.goto("/nginx/redirection");
	await page.getByRole("button", { name: "More actions" }).click();
	await page.getByRole("menuitem", { name: "Delete" }).click();
	const dialog = page.getByRole("alertdialog");
	await expect(dialog).toContainText("Are you sure you want to delete this Redirection Host?");
	await expect(dialog).toContainText("app.old.example.com");
	await expect(dialog).toContainText("new.example.com");
	await dialog.getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("Redirection Host has been deleted", { exact: true })).toBeVisible();
	await expect(rows(page)).toHaveCount(0);
	expect(await listRedirectionHosts(api)).toHaveLength(0);
});

test("tick hosts to disable or delete them together, one call per host", async ({ page, api }) => {
	const a = await createRedirectionHost(api, { domain_names: ["a.old.example.com"] });
	const b = await createRedirectionHost(api, { domain_names: ["b.old.example.com"] });
	await page.goto("/nginx/redirection");
	const calls = watchChanges(page);
	await page.getByRole("checkbox", { name: "Select all 2 Redirection Hosts" }).click();
	await page.getByRole("button", { name: "Disable 2" }).click();
	await expect(page.getByText("2 Redirection Hosts have been disabled")).toBeVisible();
	expect((await listRedirectionHosts(api)).every((host) => !host.enabled)).toBe(true);
	await page.getByRole("checkbox", { name: "Select all 2 Redirection Hosts" }).click();
	await page.getByRole("button", { name: "Delete 2" }).click();
	await expect(page.getByRole("alertdialog").getByRole("heading")).toHaveText("Delete 2 Redirection Hosts");
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("2 Redirection Hosts have been deleted")).toBeVisible();
	expect(calls.sort()).toEqual(
		[
			`POST /api/nginx/redirection-hosts/${a.id}/disable`,
			`POST /api/nginx/redirection-hosts/${b.id}/disable`,
			`DELETE /api/nginx/redirection-hosts/${a.id}`,
			`DELETE /api/nginx/redirection-hosts/${b.id}`,
		].sort(),
	);
	expect(await listRedirectionHosts(api)).toHaveLength(0);
});

test("empty list", async ({ page }) => {
	await page.goto("/nginx/redirection");
	await expect(page.getByText("There are no Redirection Hosts")).toBeVisible();
	await expect(page.getByRole("button", { name: "Add Redirection Host" })).toHaveCount(1);
	await expect(page.getByRole("searchbox")).toHaveCount(0);
});

test("view-only user can open a host but not change the list", async ({ api, signInAs }) => {
	await createRedirectionHost(api);
	const user = await createUser(api, { redirection_hosts: "view" });
	try {
		const page = await (await signInAs(user)).newPage();
		await page.goto("/nginx/redirection");
		await expect(rows(page)).toContainText("Online");
		for (const name of ["Add Redirection Host", "More actions"]) {
			await expect(page.getByRole("button", { name })).toBeHidden();
		}
		await expect(page.getByRole("checkbox")).toHaveCount(0);
		await page.getByRole("button", { name: "Edit" }).click();
		const dialog = page.getByRole("dialog", { name: "Edit Redirection Host" });
		await expect(dialog.getByLabel("Forward Domain")).toHaveValue("new.example.com");
		await expect(dialog.getByRole("button", { name: "Save" })).toBeHidden();
	} finally {
		await deleteUser(api, user.id);
	}
});

test("display options hide columns, remembered under the list's own key", async ({ page, api }) => {
	await createRedirectionHost(api);
	await page.goto("/nginx/redirection");
	await page.getByRole("button", { name: /^Display options/ }).click();
	const menu = page.getByRole("menu");
	await expect(menu.getByRole("menuitemcheckbox")).toHaveText([
		"HTTP Code",
		"Scheme",
		"Destination",
		"TLS",
		"Status",
		"Created",
	]);
	await menu.getByRole("menuitemcheckbox", { name: "Scheme" }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("columnheader", { name: "Scheme" })).toHaveCount(0);
	expect(await page.evaluate(() => localStorage.getItem("npmplus-columns-redirection-hosts"))).toBe(
		JSON.stringify(["forwardScheme"]),
	);
	expect(await page.evaluate(() => localStorage.getItem("npmplus-columns-proxy-hosts"))).toBeNull();
});

test("on a phone each host is a card without tick boxes", async ({ page, api }) => {
	await createRedirectionHost(api);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/nginx/redirection");
	const card = page.getByRole("listitem").filter({ hasText: "app.old.example.com" });
	await expect(card).toContainText("new.example.com");
	await expect(card).toContainText("Online");
	await expect(card).toContainText("301");
	await expect(page.getByRole("checkbox")).toHaveCount(0);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
