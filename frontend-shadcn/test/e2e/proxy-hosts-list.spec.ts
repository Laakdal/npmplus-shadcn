import type { APIRequestContext, Page } from "@playwright/test";
import {
	type ApiProxyHost,
	createCustomCertificate,
	createProxyHost,
	createUser,
	deleteAllProxyHosts,
	deleteUser,
	expect,
	listProxyHosts,
	test,
} from "./fixtures";

test.beforeEach(async ({ api }) => deleteAllProxyHosts(api));

const rows = (page: Page) => page.getByRole("row", { name: /example\.com/ });

async function twoOnOneOff(api: APIRequestContext) {
	const hosts: ApiProxyHost[] = [];
	for (const name of ["a", "b", "c"])
		hosts.push(await createProxyHost(api, { domain_names: [`${name}.example.com`] }));
	await api.post(`/api/nginx/proxy-hosts/${hosts[2].id}/disable`);
	return hosts;
}

function watchChanges(page: Page) {
	const calls: string[] = [];
	page.on("request", (request) => {
		const { pathname } = new URL(request.url());
		if (request.method() !== "GET" && pathname.startsWith("/api/nginx/proxy-hosts/")) {
			calls.push(`${request.method()} ${pathname}`);
		}
	});
	return calls;
}

const tick = (page: Page, domain: string) => page.getByRole("checkbox", { name: `Select ${domain}` }).click();

test("shows a host and hides owner and ID", async ({ page, api }) => {
	await createProxyHost(api);
	await page.goto("/nginx/proxy");
	const row = page.getByRole("row", { name: /app\.example\.com/ });
	await expect(row.getByRole("link", { name: "http://10.0.0.5:5678" })).toBeVisible();
	await expect(row).toContainText("Publicly Accessible");
	await expect(row).toContainText("Online");
	await expect(page.getByRole("columnheader")).toHaveText([
		"",
		"Source",
		"Destination",
		"TLS",
		"Access",
		"Status",
		"Created",
		"Actions",
	]);
	await expect(page.getByText("Showing 1-1 of 1")).toBeVisible();
});

test("shows when each host was created: its own column on desktop, a line on phones", async ({ page, api }) => {
	await createProxyHost(api);
	await page.goto("/nginx/proxy");
	const date = /^\w{3} \d{1,2}, \d{4}, \d{2}:\d{2}:\d{2}$/;
	await expect(page.getByRole("columnheader", { name: "Created" })).toBeVisible();
	const row = page.getByRole("row", { name: /app\.example\.com/ });
	await expect(row.getByRole("cell").filter({ hasText: date })).toHaveCount(1);
	expect((await row.boundingBox())?.height).toBe(40);
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(page.getByRole("main")).toContainText(/Created: \w{3} \d{1,2}, \d{4}, \d{2}:\d{2}:\d{2}/);
});

test("delete names the host and removes it", async ({ page, api }) => {
	await createProxyHost(api);
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "More actions" }).click();
	await page.getByRole("menuitem", { name: "Delete" }).click();
	const dialog = page.getByRole("alertdialog");
	await expect(dialog).toContainText("Are you sure you want to delete this Proxy Host?");
	await expect(dialog).toContainText("app.example.com");
	await expect(dialog).toContainText("http://10.0.0.5:5678");
	await dialog.getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("Proxy Host has been deleted", { exact: true })).toBeVisible();
	await expect(rows(page)).toHaveCount(0);
	expect(await listProxyHosts(api)).toHaveLength(0);
});

test("long domains fit on a phone", async ({ page, api }) => {
	const domain_names = Array.from(
		{ length: 10 },
		(_, i) => `a-very-long-subdomain-name-number-${i}.department.example.com`,
	);
	await createProxyHost(api, { domain_names });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/nginx/proxy");
	await expect(page.getByRole("listitem").filter({ hasText: domain_names[0] })).toContainText("Online");
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("search matches domain, destination and port", async ({ page, api }) => {
	await createProxyHost(api, { domain_names: ["a.example.com"], forward_host: "10.0.0.7", forward_port: 8080 });
	await createProxyHost(api, { domain_names: ["b.example.com"], forward_host: "10.0.0.8", forward_port: 9090 });
	await page.goto("/nginx/proxy");
	await expect(rows(page)).toHaveCount(2);
	await expect(page.getByText("You have 2 Proxy Hosts")).toBeVisible();
	for (const [search, match] of [
		["B.EXAMPLE", "b.example.com"],
		["10.0.0.7", "a.example.com"],
		["9090", "b.example.com"],
	]) {
		await page.getByRole("searchbox", { name: "Search" }).fill(search);
		await expect(rows(page)).toHaveCount(1);
		await expect(rows(page)).toContainText(match);
		await expect(page.getByText("You have 2 Proxy Hosts")).toBeVisible();
	}
	await page.getByRole("searchbox", { name: "Search" }).fill("   ");
	await expect(rows(page)).toHaveCount(2);
	await page.getByRole("searchbox", { name: "Search" }).fill("nothing-like-this");
	await expect(page.getByText("No results found")).toBeVisible();
	await expect(page.getByText("You have 2 Proxy Hosts")).toHaveCount(0);
});

test("sorting by source", async ({ page, api }) => {
	for (const name of ["b", "c", "a"]) await createProxyHost(api, { domain_names: [`${name}.example.com`] });
	await page.goto("/nginx/proxy");
	const source = page.getByRole("columnheader", { name: "Source" });
	await source.getByRole("button").click();
	await expect(source).toHaveAttribute("aria-sort", "ascending");
	await expect(rows(page)).toContainText(["a.example.com", "b.example.com", "c.example.com"]);
	await source.getByRole("button").click();
	await expect(source).toHaveAttribute("aria-sort", "descending");
	await expect(rows(page)).toContainText(["c.example.com", "b.example.com", "a.example.com"]);
});

test("groups by directory", async ({ page, api }) => {
	await createProxyHost(api, { domain_names: ["a.example.com"] });
	await createProxyHost(api, { domain_names: ["b.example.com"], meta: { directory: "Media" } });
	await page.goto("/nginx/proxy");
	await expect(page.getByRole("rowheader")).toHaveText(["Media", "No group"]);
	await expect(rows(page)).toContainText(["b.example.com", "a.example.com"]);
	await page.getByRole("searchbox", { name: "Search" }).fill("a.example");
	await expect(rows(page)).toHaveCount(1);
	await expect(page.getByRole("rowheader")).toHaveCount(0);
});

test("disable and enable", async ({ page, api }) => {
	await createProxyHost(api);
	await page.goto("/nginx/proxy");
	for (const [action, status, enabled, message] of [
		["Disable", "Disabled", false, "Proxy Host has been disabled"],
		["Enable", "Online", true, "Proxy Host has been enabled"],
	] as const) {
		await page.getByRole("button", { name: "More actions" }).click();
		await page.getByRole("menuitem", { name: action }).click();
		await expect(rows(page)).toContainText(status);
		await expect(page.getByText(message, { exact: true })).toBeVisible();
		expect((await listProxyHosts(api))[0].enabled).toBe(enabled);
	}
});

test("empty list", async ({ page }) => {
	await page.goto("/nginx/proxy");
	await expect(page.getByText("There are no Proxy Hosts")).toBeVisible();
	await expect(page.getByRole("button", { name: "Add Proxy Host" })).toHaveCount(1);
	await expect(page.getByRole("searchbox")).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Display options" })).toHaveCount(0);
});

test("offline host explains why", async ({ page, api }) => {
	await createProxyHost(api);
	await page.route("**/api/nginx/proxy-hosts?*", async (route) => {
		const response = await route.fetch();
		const [host] = await response.json();
		await route.fulfill({
			response,
			json: [{ ...host, meta: { nginx_online: false, nginx_err: "bad directive" } }],
		});
	});
	await page.goto("/nginx/proxy");
	await expect(page.getByText("bad directive")).toBeHidden();
	await rows(page).getByRole("button", { name: "Offline" }).focus();
	await expect(page.getByText("bad directive")).toBeVisible();
	await page.setViewportSize({ width: 390, height: 844 });
	await page.reload();
	await expect(page.getByRole("listitem").getByText("bad directive")).toBeVisible();
});

test("help opens", async ({ page }) => {
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Help" }).click();
	const heading = page.getByRole("dialog").getByRole("heading", { name: "What is a Proxy Host?" });
	await expect(heading).toBeVisible();
});

test("view-only user", async ({ api, signInAs }) => {
	await createProxyHost(api);
	const user = await createUser(api, { proxy_hosts: "view" });
	try {
		const page = await (await signInAs(user)).newPage();
		await page.goto("/nginx/proxy");
		await expect(rows(page)).toContainText("Online");
		await expect(page.getByRole("button", { name: "Edit" })).toBeVisible();
		for (const name of ["Add Proxy Host", "More actions"]) {
			await expect(page.getByRole("button", { name })).toBeHidden();
		}
		await expect(page.getByRole("checkbox")).toHaveCount(0);
	} finally {
		await deleteUser(api, user.id);
	}
});

test("a long domain wraps instead of pushing columns out of the card on a narrow desktop", async ({ page, api }) => {
	await createProxyHost(api, { domain_names: ["a-very-long-subdomain-name-for-testing.internal.example.com"] });
	await page.setViewportSize({ width: 1100, height: 800 });
	await page.goto("/nginx/proxy");
	const table = page.getByRole("table");
	await expect(table).toBeVisible();
	expect(
		await table.evaluate((element) => element.scrollWidth - (element.parentElement?.clientWidth ?? 0)),
	).toBeLessThanOrEqual(0);
});

test("tick hosts, then disable or enable them together, one call per host as in the row menu", async ({
	page,
	api,
}) => {
	const [a, , c] = await twoOnOneOff(api);
	await page.goto("/nginx/proxy");
	await expect(page.getByText(/selected$/)).toBeHidden();
	const calls = watchChanges(page);
	await tick(page, "a.example.com");
	await tick(page, "c.example.com");
	await expect(page.getByText("2 of 3 selected")).toBeVisible();
	await expect(page.getByRole("checkbox", { name: "Select all 3 Proxy Hosts" })).toHaveAttribute(
		"aria-checked",
		"mixed",
	);
	await expect(page.getByRole("row", { name: /a\.example\.com/ })).toHaveAttribute("data-state", "selected");
	await page.getByRole("button", { name: "Disable 1" }).click();
	await expect(page.getByText("1 Proxy Host has been disabled")).toBeVisible();
	await expect(page.getByText(/selected$/)).toBeHidden();
	expect(calls).toEqual([`POST /api/nginx/proxy-hosts/${a.id}/disable`]);

	await tick(page, "a.example.com");
	await tick(page, "b.example.com");
	await tick(page, "c.example.com");
	await expect(page.getByRole("button", { name: "Disable 1" })).toBeVisible();
	await page.getByRole("button", { name: "Enable 2" }).click();
	await expect(page.getByText("2 Proxy Hosts have been enabled")).toBeVisible();
	expect(calls.slice(1).sort()).toEqual(
		[`POST /api/nginx/proxy-hosts/${a.id}/enable`, `POST /api/nginx/proxy-hosts/${c.id}/enable`].sort(),
	);
	expect((await listProxyHosts(api)).every((host) => host.enabled)).toBe(true);
});

test("delete ticked hosts after one confirmation", async ({ page, api }) => {
	const [a, b] = await twoOnOneOff(api);
	await page.goto("/nginx/proxy");
	const calls = watchChanges(page);
	await tick(page, "a.example.com");
	await tick(page, "b.example.com");
	await page.getByRole("button", { name: "Delete 2" }).click();
	const dialog = page.getByRole("alertdialog");
	await expect(dialog.getByRole("heading")).toHaveText("Delete 2 Proxy Hosts");
	await expect(dialog).toContainText("Are you sure you want to delete 2 Proxy Hosts?");
	await expect(dialog).toContainText("a.example.com");
	await expect(dialog).toContainText("b.example.com");
	await dialog.getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("2 Proxy Hosts have been deleted")).toBeVisible();
	await expect(rows(page)).toHaveCount(1);
	expect(calls.sort()).toEqual(
		[`DELETE /api/nginx/proxy-hosts/${a.id}`, `DELETE /api/nginx/proxy-hosts/${b.id}`].sort(),
	);
	expect(await listProxyHosts(api)).toHaveLength(1);
});

test("when a ticked host fails to delete, the popup says why and trying again deletes only that host", async ({
	page,
	api,
}) => {
	const [a, b] = await twoOnOneOff(api);
	let failures = 1;
	await page.route(`**/api/nginx/proxy-hosts/${b.id}`, (route) =>
		route.request().method() === "DELETE" && failures-- > 0
			? route.fulfill({ status: 500, json: { error: { code: 500, message: "Host is busy" } } })
			: route.fallback(),
	);
	await page.goto("/nginx/proxy");
	const calls = watchChanges(page);
	await tick(page, "a.example.com");
	await tick(page, "b.example.com");
	await page.getByRole("button", { name: "Delete 2" }).click();
	const dialog = page.getByRole("alertdialog");
	await dialog.getByRole("button", { name: "Delete" }).click();
	await expect(dialog).toContainText("Host is busy");
	await expect(page.getByText("1 Proxy Host has been deleted")).toBeVisible();
	await expect(page.getByText("1 of 2 selected")).toBeVisible();
	await dialog.getByRole("button", { name: "Delete" }).click();
	await expect(dialog).toBeHidden();
	await expect(rows(page)).toHaveCount(1);
	expect(calls).toEqual([
		`DELETE /api/nginx/proxy-hosts/${a.id}`,
		`DELETE /api/nginx/proxy-hosts/${b.id}`,
		`DELETE /api/nginx/proxy-hosts/${b.id}`,
	]);
	expect((await listProxyHosts(api)).map((host) => host.domain_names[0])).toEqual(["c.example.com"]);
});

test("select all, clear, and acting only on ticked hosts the search still shows", async ({ page, api }) => {
	await twoOnOneOff(api);
	await page.goto("/nginx/proxy");
	const all = page.getByRole("checkbox", { name: "Select all 3 Proxy Hosts" });
	await all.click();
	await expect(page.getByText("3 of 3 selected")).toBeVisible();
	await expect(page.getByRole("button", { name: "Select all 3 Proxy Hosts" })).toBeHidden();
	await page.getByRole("button", { name: "Clear selection" }).click();
	await expect(page.getByText(/selected$/)).toBeHidden();
	await expect(all).toHaveAttribute("aria-checked", "false");

	await tick(page, "a.example.com");
	await page.getByRole("button", { name: "Select all 3 Proxy Hosts" }).click();
	await expect(page.getByText("3 of 3 selected")).toBeVisible();
	await expect(all).toHaveAttribute("aria-checked", "true");

	await page.getByRole("searchbox", { name: "Search" }).fill("a.example");
	await expect(page.getByText("1 of 1 selected")).toBeVisible();
	await page.getByRole("button", { name: "Delete 1" }).click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("1 Proxy Host has been deleted")).toBeVisible();
	expect((await listProxyHosts(api)).map((host) => host.domain_names[0]).sort()).toEqual([
		"b.example.com",
		"c.example.com",
	]);
});

test("ticking is for the desktop table: phone cards have no tick boxes", async ({ page, api }) => {
	await createProxyHost(api);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/nginx/proxy");
	await expect(page.getByRole("listitem").filter({ hasText: "app.example.com" })).toBeVisible();
	await expect(page.getByRole("checkbox")).toHaveCount(0);
});

test("display options hide and show columns, remembered in this browser", async ({ page, api }) => {
	await createProxyHost(api);
	await page.goto("/nginx/proxy");
	const options = page.getByRole("button", { name: /^Display options/ });
	await options.click();
	const menu = page.getByRole("menu");
	await expect(menu.getByRole("menuitemcheckbox")).toHaveText(["Destination", "TLS", "Access", "Status", "Created"]);
	await menu.getByRole("menuitemcheckbox", { name: "TLS" }).click();
	await menu.getByRole("menuitemcheckbox", { name: "Created" }).click();
	await expect(menu.getByRole("menuitemcheckbox", { name: "TLS" })).toHaveAttribute("aria-checked", "false");
	await page.keyboard.press("Escape");
	const headings = ["", "Source", "Destination", "Access", "Status", "Actions"];
	await expect(page.getByRole("columnheader")).toHaveText(headings);
	await expect(options).toContainText("Display options have been changed");
	expect(await page.evaluate(() => localStorage.getItem("npmplus-columns-proxy-hosts"))).toBe(
		JSON.stringify(["certificate", "createdOn"]),
	);
	await page.reload();
	await expect(page.getByRole("columnheader")).toHaveText(headings);
	await options.click();
	await menu.getByRole("menuitem", { name: "Reset" }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("columnheader")).toHaveCount(8);
	await expect(options).not.toContainText("changed");
});

test("display options ignore stored columns that no longer exist or can't be hidden", async ({ page, api }) => {
	await createProxyHost(api);
	await page.addInitScript(() =>
		localStorage.setItem(
			"npmplus-columns-proxy-hosts",
			JSON.stringify(["gone", "forwardHost", 7, "domainNames", "actions"]),
		),
	);
	await page.goto("/nginx/proxy");
	await expect(page.getByRole("columnheader")).toHaveText([
		"",
		"Source",
		"TLS",
		"Access",
		"Status",
		"Created",
		"Actions",
	]);
});

test("on a phone, Edit sits at the same height in every card, even when the status line wraps", async ({
	page,
	api,
}) => {
	const certificate = await createCustomCertificate(api, "Phone card certificate");
	await createProxyHost(api, { domain_names: ["plain.example.com"] });
	await createProxyHost(api, { domain_names: ["secure.example.com"], certificate_id: certificate.id });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/nginx/proxy");
	const edits = page.getByRole("button", { name: "Edit", exact: true });
	await expect(edits).toHaveCount(2);
	const offsets: number[] = [];
	for (const [index, status] of (await page.getByText("Online", { exact: true }).all()).entries()) {
		const edit = await edits.nth(index).boundingBox();
		const line = await status.boundingBox();
		offsets.push(Math.round((edit?.y ?? 0) - (line?.y ?? 0)));
	}
	expect(offsets[0]).toBe(offsets[1]);
});

test("on a phone, an nginx error shows one line until tapped", async ({ page, api }) => {
	await createProxyHost(api, {
		domain_names: ["broken.example.com"],
		forward_host: "10.0.0.99:8080",
		forward_port: 8080,
	});
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/nginx/proxy");
	const error = page.getByText(/nginx: \[emerg\]/).first();
	await expect(error).toBeVisible();
	expect((await error.boundingBox())?.height).toBeLessThanOrEqual(20);
	await expect(page.getByText(/test failed/)).toBeHidden();
	await error.click();
	await expect(page.getByText(/test failed/)).toBeVisible();
});

test("Space ticks a box and keeps the keyboard on it", async ({ page, api }) => {
	await twoOnOneOff(api);
	await page.goto("/nginx/proxy");
	const box = page.getByRole("checkbox", { name: "Select a.example.com" });
	await box.focus();
	await page.keyboard.press("Space");
	await expect(box).toBeChecked();
	await expect(box).toBeFocused();
	await page.keyboard.press("Space");
	await expect(box).not.toBeChecked();
	await expect(box).toBeFocused();
});

test("deleting a ticked host from its row menu leaves the select-all box empty", async ({ page, api }) => {
	await twoOnOneOff(api);
	await page.goto("/nginx/proxy");
	await tick(page, "c.example.com");
	await page
		.getByRole("row", { name: /c\.example\.com/ })
		.getByRole("button", { name: "More actions" })
		.click();
	await page.getByRole("menuitem", { name: "Delete" }).click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
	await expect(rows(page)).toHaveCount(2);
	await expect(page.getByRole("checkbox", { name: /^Select all/ })).toHaveAttribute("aria-checked", "false");
});
