import type { Page } from "@playwright/test";
import { createStream, createUser, deleteAllStreams, deleteUser, expect, listStreams, test } from "./fixtures";

test.beforeEach(async ({ api }) => deleteAllStreams(api));
test.afterAll(async ({ api }) => deleteAllStreams(api));

const rows = (page: Page) => page.getByRole("row", { name: /10\.0\.0\./ });

function watchChanges(page: Page) {
	const calls: string[] = [];
	page.on("request", (request) => {
		const { pathname } = new URL(request.url());
		if (request.method() !== "GET" && pathname.startsWith("/api/nginx/streams/")) {
			calls.push(`${request.method()} ${pathname}`);
		}
	});
	return calls;
}

test("shows a stream with its port, description, destination and protocols, and hides owner and ID", async ({
	page,
	api,
}) => {
	await createStream(api, { npmplus_description: "Game server", npmplus_proxy_protocol_forwarding: true });
	await page.goto("/nginx/stream");
	await expect(page.getByRole("heading", { name: "Streams" })).toBeVisible();
	await expect(page.getByText("Forward TCP and UDP ports to another server.")).toBeVisible();
	await expect(page.getByText("You have 1 Stream")).toBeVisible();
	await expect(page.getByRole("columnheader")).toHaveText([
		"",
		"Incoming Port",
		"Description",
		"Destination",
		"Protocol",
		"TLS",
		"Status",
		"Created",
		"Actions",
	]);
	await expect(rows(page).getByRole("cell")).toContainText([
		"",
		"9100",
		"Game server",
		"10.0.0.7:9101",
		"TCPProxy Protocol v1",
		"No TLS",
		"Online",
	]);
	await expect(page.getByText("Showing 1-1 of 1")).toBeVisible();
});

test("a stream without a forwarding port or description shows the host alone and a dash", async ({ page, api }) => {
	await createStream(api, { forwarding_port: null, udp_forwarding: true, tcp_forwarding: false });
	await page.goto("/nginx/stream");
	await expect(rows(page).getByRole("cell")).toContainText(["", "9100", "—", "10.0.0.7", "UDP"]);
});

test("search matches ports, host, description and group, as in the original", async ({ page, api }) => {
	await createStream(api, { incoming_port: "9100", forwarding_host: "10.0.0.7", forwarding_port: "7001" });
	await createStream(api, {
		incoming_port: "9102",
		forwarding_host: "10.0.0.8",
		forwarding_port: "7002",
		npmplus_description: "Game server",
		meta: { directory: "Media" },
	});
	await page.goto("/nginx/stream");
	await expect(rows(page)).toHaveCount(2);
	for (const [search, match] of [
		["9102", "10.0.0.8"],
		["7001", "10.0.0.7"],
		["0.0.8", "10.0.0.8"],
		["GAME", "10.0.0.8"],
		["media", "10.0.0.8"],
	]) {
		await page.getByRole("searchbox", { name: "Search" }).fill(search);
		await expect(rows(page)).toHaveCount(1);
		await expect(rows(page)).toContainText(match);
	}
	await page.getByRole("searchbox", { name: "Search" }).fill("udp");
	await expect(page.getByText("No results found")).toBeVisible();
});

test("groups by group, with ungrouped streams last", async ({ page, api }) => {
	await createStream(api, { incoming_port: "9100", forwarding_host: "10.0.0.7" });
	await createStream(api, { incoming_port: "9102", forwarding_host: "10.0.0.8", meta: { directory: "Media" } });
	await page.goto("/nginx/stream");
	await expect(page.getByRole("rowheader")).toHaveText(["Media", "No group"]);
	await expect(rows(page)).toContainText(["10.0.0.8", "10.0.0.7"]);
});

test("disable and enable from the row menu, which has no Clone", async ({ page, api }) => {
	await createStream(api);
	await page.goto("/nginx/stream");
	await page.getByRole("button", { name: "More actions" }).click();
	await expect(page.getByRole("menuitem")).toHaveText(["Disable", "Delete"]);
	await page.keyboard.press("Escape");
	for (const [action, status, enabled, message] of [
		["Disable", "Disabled", false, "Stream has been disabled"],
		["Enable", "Online", true, "Stream has been enabled"],
	] as const) {
		await page.getByRole("button", { name: "More actions" }).click();
		await page.getByRole("menuitem", { name: action }).click();
		await expect(rows(page)).toContainText(status);
		await expect(page.getByText(message, { exact: true })).toBeVisible();
		expect((await listStreams(api))[0].enabled).toBe(enabled);
	}
});

test("delete names the port, description and destination, then removes it", async ({ page, api }) => {
	await createStream(api, { npmplus_description: "Game server" });
	await page.goto("/nginx/stream");
	await page.getByRole("button", { name: "More actions" }).click();
	await page.getByRole("menuitem", { name: "Delete" }).click();
	const dialog = page.getByRole("alertdialog");
	await expect(dialog).toContainText("Are you sure you want to delete this Stream?");
	await expect(dialog).toContainText("Incoming Port 9100 · Game server");
	await expect(dialog).toContainText("10.0.0.7:9101");
	await dialog.getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("Stream has been deleted", { exact: true })).toBeVisible();
	await expect(rows(page)).toHaveCount(0);
	expect(await listStreams(api)).toHaveLength(0);
});

test("tick streams to disable or delete them together, one call per stream", async ({ page, api }) => {
	const a = await createStream(api, { incoming_port: "9100" });
	const b = await createStream(api, { incoming_port: "9102" });
	await page.goto("/nginx/stream");
	const calls = watchChanges(page);
	await page.getByRole("checkbox", { name: "Select all 2 Streams" }).click();
	await page.getByRole("button", { name: "Disable 2" }).click();
	await expect(page.getByText("2 Streams have been disabled")).toBeVisible();
	expect((await listStreams(api)).every((stream) => !stream.enabled)).toBe(true);
	await page.getByRole("checkbox", { name: "Select all 2 Streams" }).click();
	await page.getByRole("button", { name: "Delete 2" }).click();
	await expect(page.getByRole("alertdialog").getByRole("heading")).toHaveText("Delete 2 Streams");
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("2 Streams have been deleted")).toBeVisible();
	expect(calls.sort()).toEqual(
		[
			`POST /api/nginx/streams/${a.id}/disable`,
			`POST /api/nginx/streams/${b.id}/disable`,
			`DELETE /api/nginx/streams/${a.id}`,
			`DELETE /api/nginx/streams/${b.id}`,
		].sort(),
	);
	expect(await listStreams(api)).toHaveLength(0);
});

test("a stream nginx refused explains why", async ({ page, api }) => {
	await createStream(api, { npmplus_advanced_config: "this is not nginx;" });
	await page.goto("/nginx/stream");
	const error = 'unknown directive "this"';
	await expect(page.getByText(error)).toBeHidden();
	await rows(page).getByRole("button", { name: "Offline" }).focus();
	await expect(page.getByText(error)).toBeVisible();
	await page.setViewportSize({ width: 390, height: 844 });
	await page.reload();
	await expect(page.getByRole("listitem").getByText(error)).toBeVisible();
});

test("empty list", async ({ page }) => {
	await page.goto("/nginx/stream");
	await expect(page.getByText("There are no Streams")).toBeVisible();
	await expect(page.getByRole("button", { name: "Add Stream" })).toHaveCount(1);
	await expect(page.getByRole("searchbox")).toHaveCount(0);
});

test("view-only user can open a stream but not change the list", async ({ api, signInAs }) => {
	await createStream(api);
	const user = await createUser(api, { streams: "view" });
	try {
		const page = await (await signInAs(user)).newPage();
		await page.goto("/nginx/stream");
		await expect(rows(page)).toContainText("Online");
		for (const name of ["Add Stream", "More actions"]) {
			await expect(page.getByRole("button", { name })).toBeHidden();
		}
		await expect(page.getByRole("checkbox")).toHaveCount(0);
		await page.getByRole("button", { name: "Edit" }).click();
		const dialog = page.getByRole("dialog", { name: "Edit Stream" });
		await expect(dialog.getByLabel("Incoming Port")).toHaveValue("9100");
		await expect(dialog.getByRole("button", { name: "Save" })).toBeHidden();
	} finally {
		await deleteUser(api, user.id);
	}
});

test("display options hide columns, remembered under the list's own key", async ({ page, api }) => {
	await createStream(api);
	await page.goto("/nginx/stream");
	await page.getByRole("button", { name: /^Display options/ }).click();
	const menu = page.getByRole("menu");
	await expect(menu.getByRole("menuitemcheckbox")).toHaveText([
		"Description",
		"Destination",
		"Protocol",
		"TLS",
		"Status",
		"Created",
	]);
	await menu.getByRole("menuitemcheckbox", { name: "Protocol" }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("columnheader", { name: "Protocol" })).toHaveCount(0);
	expect(await page.evaluate(() => localStorage.getItem("npmplus-columns-streams"))).toBe(
		JSON.stringify(["protocol"]),
	);
});

test("on a phone each stream is a card without tick boxes", async ({ page, api }) => {
	await createStream(api, { npmplus_description: "Game server" });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/nginx/stream");
	const card = page.getByRole("listitem").filter({ hasText: "10.0.0.7:9101" });
	await expect(card).toContainText("Incoming Port 9100 · Game server");
	await expect(card).toContainText("Online");
	await expect(card).toContainText("TCP");
	await expect(page.getByRole("checkbox")).toHaveCount(0);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
