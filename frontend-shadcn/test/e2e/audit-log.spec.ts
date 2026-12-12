import type { Page } from "@playwright/test";
import { createStream, createUser, deleteAllStreams, deleteUser, expect, test } from "./fixtures";

test.beforeEach(async ({ api }) => deleteAllStreams(api));
test.afterAll(async ({ api }) => deleteAllStreams(api));

// Events can't be deleted, so each test makes a stream on a port no earlier run used.
let lastPort = 0;
const newPort = () => {
	lastPort = Math.max(lastPort + 1, 10000 + (Math.floor(Date.now() / 1000) % 50000));
	return String(lastPort);
};
const exactly = (port: string) => new RegExp(`(?<!\\d)${port}(?!\\d)`);
const eventRow = (page: Page, port: string) =>
	page
		.getByRole("row")
		.filter({ hasText: "Created" })
		.filter({ hasText: exactly(port) });

test("lists events like Cloudflare's logs: time, action, object, name and user, with no tick boxes, menus or Add button", async ({
	page,
	api,
}) => {
	const port = newPort();
	const me = await (await api.get("/api/users/me")).json();
	await createStream(api, { incoming_port: port });
	await page.goto("/audit-log");
	await expect(page.getByRole("heading", { name: "Audit Logs" })).toBeVisible();
	await expect(page.getByRole("columnheader")).toHaveText(["", "Timestamp", "Action", "Object", "Name", "User"]);
	const row = eventRow(page, port);
	await expect(row.getByRole("cell")).toHaveText([
		"",
		/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} GMT/,
		"Created",
		"Stream",
		port,
		me.name,
	]);
	await expect(page.locator("thead button"), "no sort buttons, as in Cloudflare's logs").toHaveCount(0);
	await expect(page.getByRole("checkbox")).toHaveCount(0);
	await expect(page.getByRole("button", { name: "More" })).toHaveCount(0);
	await expect(page.getByRole("button", { name: /^Add/ })).toHaveCount(0);
});

test("search matches the object type, the action and the saved details, as in the original", async ({ page, api }) => {
	const port = newPort();
	await createStream(api, { incoming_port: port, forwarding_host: "10.0.0.72" });
	await page.goto("/audit-log");
	const search = page.getByRole("searchbox", { name: "Search" });
	for (const text of ["10.0.0.72", "STREAM", "created"]) {
		await search.fill(text);
		await expect(eventRow(page, port)).toBeVisible();
	}
	await search.fill("10.0.0.73");
	await expect(eventRow(page, port)).toHaveCount(0);
});

test("the chevron or a click on the row opens the event's saved details as JSON below it", async ({ page, api }) => {
	const port = newPort();
	await createStream(api, { incoming_port: port, forwarding_host: "10.0.0.73" });
	await page.goto("/audit-log");
	const chevron = eventRow(page, port).getByRole("button", { name: "View Details" });
	await chevron.click();
	await expect(chevron).toHaveAttribute("aria-expanded", "true");
	const details = page.locator("pre");
	await expect(details).toHaveCount(1);
	expect(JSON.parse((await details.textContent()) ?? "")).toMatchObject({
		incomingPort: port,
		forwardingHost: "10.0.0.73",
	});
	await eventRow(page, port).getByRole("cell").nth(3).click();
	await expect(chevron).toHaveAttribute("aria-expanded", "false");
	await expect(details).toHaveCount(0);
});

test("display options hide the user column", async ({ page, api }) => {
	const port = newPort();
	await createStream(api, { incoming_port: port });
	await page.goto("/audit-log");
	await page.getByRole("button", { name: /^Display options/ }).click();
	await page.getByRole("menuitemcheckbox", { name: "User" }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("columnheader")).toHaveText(["", "Timestamp", "Action", "Object", "Name"]);
	expect(await page.evaluate(() => localStorage.getItem("npmplus-columns-audit-log"))).toContain("user");
	await page.evaluate(() => localStorage.removeItem("npmplus-columns-audit-log"));
});

test("on a phone each event is a card with its details button", async ({ page, api }) => {
	const port = newPort();
	await createStream(api, { incoming_port: port });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/audit-log");
	const card = page
		.getByRole("listitem")
		.filter({ hasText: "Created" })
		.filter({ hasText: exactly(port) });
	await card.getByRole("button", { name: "View Details" }).click();
	await expect(card.locator("pre")).toContainText(`"incomingPort": "${port}"`);
});

test("only admins see the audit log, in the menu and on the page", async ({ api, signInAs }) => {
	const user = await createUser(api, { streams: "manage" });
	try {
		const page = await (await signInAs(user)).newPage();
		await page.goto("/audit-log");
		await expect(page.getByRole("link", { name: "Audit Logs" })).toHaveCount(0);
		await expect(page.getByRole("row")).toHaveCount(0);
	} finally {
		await deleteUser(api, user.id);
	}
});
