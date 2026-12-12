import type { Page } from "@playwright/test";
import { createDeadHost, createUser, deleteAllDeadHosts, deleteUser, expect, listDeadHosts, test } from "./fixtures";

test.beforeEach(async ({ api }) => deleteAllDeadHosts(api));
test.afterAll(async ({ api }) => deleteAllDeadHosts(api));

const rows = (page: Page) => page.getByRole("row", { name: /gone\.example\.com/ });

function watchChanges(page: Page) {
	const calls: string[] = [];
	page.on("request", (request) => {
		const { pathname } = new URL(request.url());
		if (request.method() !== "GET" && pathname.startsWith("/api/nginx/dead-hosts/")) {
			calls.push(`${request.method()} ${pathname}`);
		}
	});
	return calls;
}

test("shows a host with its TLS, status and date, and hides owner and ID", async ({ page, api }) => {
	await createDeadHost(api);
	await page.goto("/nginx/404");
	await expect(page.getByRole("heading", { name: "404 Hosts" })).toBeVisible();
	await expect(page.getByText("Answer requests for your domains with a Not Found page.")).toBeVisible();
	await expect(page.getByText("You have 1 404 Host")).toBeVisible();
	await expect(page.getByRole("columnheader")).toHaveText(["", "Source", "TLS", "Status", "Created", "Actions"]);
	const row = page.getByRole("row", { name: /app\.gone\.example\.com/ });
	await expect(row.getByRole("cell")).toContainText(["", "app.gone.example.com", "No TLS", "Online"]);
	await expect(page.getByText("Showing 1-1 of 1")).toBeVisible();
});

test("search matches domain and group only, as in the original", async ({ page, api }) => {
	await createDeadHost(api, { domain_names: ["a.gone.example.com"] });
	await createDeadHost(api, { domain_names: ["b.gone.example.com"], meta: { directory: "Media" } });
	await page.goto("/nginx/404");
	await expect(rows(page)).toHaveCount(2);
	for (const [search, match] of [
		["B.GONE", "b.gone.example.com"],
		["media", "b.gone.example.com"],
	]) {
		await page.getByRole("searchbox", { name: "Search" }).fill(search);
		await expect(rows(page)).toHaveCount(1);
		await expect(rows(page)).toContainText(match);
	}
	await page.getByRole("searchbox", { name: "Search" }).fill("online");
	await expect(page.getByText("No results found")).toBeVisible();
});

test("groups by group, with ungrouped hosts last", async ({ page, api }) => {
	await createDeadHost(api, { domain_names: ["a.gone.example.com"] });
	await createDeadHost(api, { domain_names: ["b.gone.example.com"], meta: { directory: "Media" } });
	await page.goto("/nginx/404");
	await expect(page.getByRole("rowheader")).toHaveText(["Media", "No group"]);
	await expect(rows(page)).toContainText(["b.gone.example.com", "a.gone.example.com"]);
});

test("disable and enable from the row menu, which has no Clone", async ({ page, api }) => {
	await createDeadHost(api);
	await page.goto("/nginx/404");
	await page.getByRole("button", { name: "More actions" }).click();
	await expect(page.getByRole("menuitem")).toHaveText(["Disable", "Delete"]);
	await page.keyboard.press("Escape");
	for (const [action, status, enabled, message] of [
		["Disable", "Disabled", false, "404 Host has been disabled"],
		["Enable", "Online", true, "404 Host has been enabled"],
	] as const) {
		await page.getByRole("button", { name: "More actions" }).click();
		await page.getByRole("menuitem", { name: action }).click();
		await expect(rows(page)).toContainText(status);
		await expect(page.getByText(message, { exact: true })).toBeVisible();
		expect((await listDeadHosts(api))[0].enabled).toBe(enabled);
	}
});

test("delete names the host, then removes it", async ({ page, api }) => {
	await createDeadHost(api);
	await page.goto("/nginx/404");
	await page.getByRole("button", { name: "More actions" }).click();
	await page.getByRole("menuitem", { name: "Delete" }).click();
	const dialog = page.getByRole("alertdialog");
	await expect(dialog).toContainText("Are you sure you want to delete this 404 Host?");
	await expect(dialog).toContainText("app.gone.example.com");
	await dialog.getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("404 Host has been deleted", { exact: true })).toBeVisible();
	await expect(rows(page)).toHaveCount(0);
	expect(await listDeadHosts(api)).toHaveLength(0);
});

test("tick hosts to disable or delete them together, one call per host", async ({ page, api }) => {
	const a = await createDeadHost(api, { domain_names: ["a.gone.example.com"] });
	const b = await createDeadHost(api, { domain_names: ["b.gone.example.com"] });
	await page.goto("/nginx/404");
	const calls = watchChanges(page);
	await page.getByRole("checkbox", { name: "Select all 2 404 Hosts" }).click();
	await page.getByRole("button", { name: "Disable 2" }).click();
	await expect(page.getByText("2 404 Hosts have been disabled")).toBeVisible();
	expect((await listDeadHosts(api)).every((host) => !host.enabled)).toBe(true);
	await page.getByRole("checkbox", { name: "Select all 2 404 Hosts" }).click();
	await page.getByRole("button", { name: "Delete 2" }).click();
	await expect(page.getByRole("alertdialog").getByRole("heading")).toHaveText("Delete 2 404 Hosts");
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("2 404 Hosts have been deleted")).toBeVisible();
	expect(calls.sort()).toEqual(
		[
			`POST /api/nginx/dead-hosts/${a.id}/disable`,
			`POST /api/nginx/dead-hosts/${b.id}/disable`,
			`DELETE /api/nginx/dead-hosts/${a.id}`,
			`DELETE /api/nginx/dead-hosts/${b.id}`,
		].sort(),
	);
	expect(await listDeadHosts(api)).toHaveLength(0);
});

test("a host nginx refused explains why", async ({ page, api }) => {
	await createDeadHost(api, { advanced_config: "this is not nginx;" });
	await page.goto("/nginx/404");
	const error = 'unknown directive "this"';
	await expect(page.getByText(error)).toBeHidden();
	await rows(page).getByRole("button", { name: "Offline" }).focus();
	await expect(page.getByText(error)).toBeVisible();
	await page.setViewportSize({ width: 390, height: 844 });
	await page.reload();
	await expect(page.getByRole("listitem").getByText(error)).toBeVisible();
});

test("empty list", async ({ page }) => {
	await page.goto("/nginx/404");
	await expect(page.getByText("There are no 404 Hosts")).toBeVisible();
	await expect(page.getByRole("button", { name: "Add 404 Host" })).toHaveCount(1);
	await expect(page.getByRole("searchbox")).toHaveCount(0);
});

test("Add opens an empty popup", async ({ page }) => {
	await page.goto("/nginx/404");
	await page.getByRole("button", { name: "Add 404 Host" }).click();
	await expect(page.getByRole("dialog", { name: "Add 404 Host" })).toBeVisible();
});

test("view-only user can open a host but not change the list", async ({ api, signInAs }) => {
	await createDeadHost(api);
	const user = await createUser(api, { dead_hosts: "view" });
	try {
		const page = await (await signInAs(user)).newPage();
		await page.goto("/nginx/404");
		await expect(rows(page)).toContainText("Online");
		for (const name of ["Add 404 Host", "More actions"]) {
			await expect(page.getByRole("button", { name })).toBeHidden();
		}
		await expect(page.getByRole("checkbox")).toHaveCount(0);
		await page.getByRole("button", { name: "Edit" }).click();
		const dialog = page.getByRole("dialog", { name: "Edit 404 Host" });
		await expect(dialog).toContainText("app.gone.example.com");
		await expect(dialog.getByRole("button", { name: "Save" })).toBeHidden();
	} finally {
		await deleteUser(api, user.id);
	}
});

test("display options hide columns, remembered under the list's own key", async ({ page, api }) => {
	await createDeadHost(api);
	await page.goto("/nginx/404");
	await page.getByRole("button", { name: /^Display options/ }).click();
	const menu = page.getByRole("menu");
	await expect(menu.getByRole("menuitemcheckbox")).toHaveText(["TLS", "Status", "Created"]);
	await menu.getByRole("menuitemcheckbox", { name: "TLS" }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("columnheader", { name: "TLS" })).toHaveCount(0);
	expect(await page.evaluate(() => localStorage.getItem("npmplus-columns-dead-hosts"))).toBe(
		JSON.stringify(["certificate"]),
	);
	expect(await page.evaluate(() => localStorage.getItem("npmplus-columns-redirection-hosts"))).toBeNull();
});

test("on a phone each host is a card without tick boxes", async ({ page, api }) => {
	await createDeadHost(api);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/nginx/404");
	const card = page.getByRole("listitem").filter({ hasText: "app.gone.example.com" });
	await expect(card).toContainText("Online");
	await expect(card).toContainText("No TLS");
	await expect(page.getByRole("checkbox")).toHaveCount(0);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
