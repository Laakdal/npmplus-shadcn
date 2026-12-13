import type { Locator, Page } from "@playwright/test";
import {
	createProxyHost,
	createStream,
	deleteAllProxyHosts,
	deleteAllStreams,
	expect,
	listProxyHosts,
	test,
} from "./fixtures";
import { proxyHostDialog } from "./proxy-host-dialog";

const focused = (target: Locator) => expect(target).toBeFocused();

async function tabTo(page: Page, target: Locator, key = "Tab") {
	await target.waitFor({ state: "attached" });
	for (let presses = 0; presses < 60; presses++) {
		if (await target.evaluate((element) => element === document.activeElement)) return;
		await page.keyboard.press(key);
	}
	throw new Error(`${key} never reached ${target}`);
}

async function pressAndStayIn(page: Page, key: string, layer: string) {
	await page.keyboard.press(key);
	await page.waitForFunction(() => !document.activeElement?.hasAttribute("data-base-ui-focus-guard"));
	expect(await page.evaluate((selector) => Boolean(document.activeElement?.closest(selector)), layer)).toBe(true);
}

test.beforeEach(async ({ api }) => {
	await deleteAllProxyHosts(api);
});

test("Escape closes a select inside a popup, then the popup, and focus goes back each time", async ({ page }) => {
	await page.goto("/nginx/proxy");
	const add = page.getByRole("button", { name: "Add Proxy Host" }).first();
	await tabTo(page, add);
	await page.keyboard.press("Enter");
	const dialog = proxyHostDialog(page);
	await expect(dialog).toBeVisible();

	const scheme = dialog.getByLabel("Scheme");
	await tabTo(page, scheme);
	await page.keyboard.press("Enter");
	await expect(page.getByRole("listbox")).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("listbox")).toBeHidden();
	await expect(dialog).toBeVisible();
	await focused(scheme);

	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
	await focused(add);
});

test("a select, a switch and the group box work from the keyboard", async ({ page, api }) => {
	await page.goto("/nginx/proxy");
	await tabTo(page, page.getByRole("button", { name: "Add Proxy Host" }).first());
	await page.keyboard.press("Enter");
	const dialog = proxyHostDialog(page);

	await tabTo(page, dialog.getByLabel("Domain Names"));
	await page.keyboard.type("keys.example.com");
	await page.keyboard.press("Enter");
	const scheme = dialog.getByLabel("Scheme");
	await tabTo(page, scheme);
	await page.keyboard.press("ArrowDown");
	await expect(page.getByRole("listbox")).toBeVisible();
	await page.keyboard.press("ArrowDown");
	await page.keyboard.press("Enter");
	await expect(page.getByRole("listbox")).toBeHidden();
	await expect(scheme).toHaveText(/https:\/\//);
	await focused(scheme);

	await tabTo(page, dialog.getByLabel("Forward Hostname / IP / Path"));
	await page.keyboard.type("10.0.0.9");
	await tabTo(page, dialog.getByLabel("Forward Port"));
	await page.keyboard.type("8443");
	await tabTo(page, dialog.getByLabel("Group"));
	await page.keyboard.type("Media");

	const more = dialog.locator("[data-slot=collapsible-trigger]").filter({ hasText: /^Additional settings/ });
	await tabTo(page, more);
	await page.keyboard.press("Enter");
	const options = dialog.locator("[data-slot=collapsible-trigger]").filter({ hasText: /^Options/ });
	await tabTo(page, options);
	await page.keyboard.press("Space");
	const noindex = dialog.getByRole("switch", { name: "Send noindex header" });
	await tabTo(page, noindex);
	await page.keyboard.press("Space");
	await expect(noindex).toBeChecked();

	await tabTo(page, dialog.getByRole("button", { name: "Save changes" }));
	await page.keyboard.press("Enter");
	await expect(dialog).toBeHidden();
	expect((await listProxyHosts(api))[0]).toMatchObject({
		domain_names: ["keys.example.com"],
		forward_scheme: "https",
		forward_port: 8443,
	});
});

test("the unsaved-change warning works from the keyboard", async ({ page }) => {
	await page.goto("/nginx/proxy");
	const add = page.getByRole("button", { name: "Add Proxy Host" }).first();
	await tabTo(page, add);
	await page.keyboard.press("Enter");
	const dialog = proxyHostDialog(page);
	const host = dialog.getByLabel("Forward Hostname / IP / Path");
	await tabTo(page, host);
	await page.keyboard.type("10.0.0.9");

	const warning = page.getByRole("alertdialog", { name: "Discard changes?" });
	await page.keyboard.press("Escape");
	await expect(warning).toBeVisible();
	await expect(warning.getByRole("button", { name: "Keep editing" })).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(warning).toBeHidden();
	await expect(dialog).toBeVisible();
	await expect(host).toHaveValue("10.0.0.9");

	await page.keyboard.press("Escape");
	await expect(warning).toBeVisible();
	await tabTo(page, warning.getByRole("button", { name: "Discard" }));
	await page.keyboard.press("Enter");
	await expect(warning).toBeHidden();
	await expect(dialog).toBeHidden();
	await focused(add);
});

test("Tab stays inside a popup and its warning", async ({ page }) => {
	await page.goto("/nginx/proxy");
	await tabTo(page, page.getByRole("button", { name: "Add Proxy Host" }).first());
	await page.keyboard.press("Enter");
	const dialog = proxyHostDialog(page);
	await dialog.getByLabel("Domain Names").waitFor();
	for (let presses = 0; presses < 25; presses++) {
		await pressAndStayIn(page, presses % 3 === 2 ? "Shift+Tab" : "Tab", "[role=dialog]");
	}
	await tabTo(page, dialog.getByLabel("Forward Hostname / IP / Path"));
	await page.keyboard.type("10.0.0.9");
	await page.keyboard.press("Escape");
	const warning = page.getByRole("alertdialog");
	await expect(warning).toBeVisible();
	for (let presses = 0; presses < 6; presses++) {
		await pressAndStayIn(page, "Tab", "[role=alertdialog]");
	}
});

test("the row menu opens, moves and closes from the keyboard", async ({ page, api }) => {
	await createProxyHost(api, { domain_names: ["menu.example.com"] });
	await page.goto("/nginx/proxy");
	const more = page.getByRole("button", { name: "More actions" });
	await tabTo(page, more);
	await page.keyboard.press("Enter");
	const menu = page.getByRole("menu");
	await expect(menu).toBeVisible();
	await expect(menu.getByRole("menuitem").first()).toBeFocused();
	await page.keyboard.press("ArrowDown");
	await expect(menu.getByRole("menuitem").nth(1)).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(menu).toBeHidden();
	await focused(more);

	await page.keyboard.press("ArrowDown");
	await expect(menu).toBeVisible();
	await page.keyboard.press("End");
	await expect(menu.getByRole("menuitem", { name: "Delete" })).toBeFocused();
	await page.keyboard.press("Enter");
	const confirm = page.getByRole("alertdialog");
	await expect(confirm).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(confirm).toBeHidden();
	await focused(more);
	expect(await listProxyHosts(api)).toHaveLength(1);
});

test("ticking rows and the bulk buttons work from the keyboard", async ({ page, api }) => {
	await createProxyHost(api, { domain_names: ["one.example.com"] });
	await createProxyHost(api, { domain_names: ["two.example.com"] });
	await page.goto("/nginx/proxy");
	const all = page.getByRole("checkbox", { name: /^Select all/ });
	await tabTo(page, all);
	await page.keyboard.press("Space");
	await expect(all).toBeChecked();
	await tabTo(page, page.getByRole("button", { name: "Clear selection" }), "Shift+Tab");
	await page.keyboard.press("Enter");
	await expect(all).not.toBeChecked();

	await tabTo(page, all);
	await page.keyboard.press("Space");
	await tabTo(page, page.getByRole("button", { name: /^Disable/ }), "Shift+Tab");
	await page.keyboard.press("Enter");
	await expect.poll(async () => (await listProxyHosts(api)).every((host) => !host.enabled)).toBe(true);
	await expect(page.getByRole("button", { name: "Clear selection" })).toBeHidden();
	await page.keyboard.press("Tab");
	expect(await page.evaluate(() => Boolean(document.activeElement?.closest("main")))).toBe(true);
});

test("display options open, toggle a column and close from the keyboard", async ({ page, api }) => {
	await createProxyHost(api, { domain_names: ["columns.example.com"] });
	await page.goto("/nginx/proxy");
	const button = page.getByRole("button", { name: "Display options" });
	await tabTo(page, button);
	await page.keyboard.press("Enter");
	const created = page.getByRole("menuitemcheckbox", { name: "Created" });
	await expect(created).toBeVisible();
	await tabTo(page, created, "ArrowDown");
	await page.keyboard.press("Space");
	await expect(page.getByRole("columnheader", { name: "Created" })).toBeHidden();
	await page.keyboard.press("Escape");
	await focused(button);
	await page.keyboard.press("Enter");
	await tabTo(page, created, "ArrowDown");
	await page.keyboard.press("Space");
	await expect(page.getByRole("columnheader", { name: "Created" })).toBeVisible();
	await page.keyboard.press("Escape");
});

test("audit-log rows open and close from the keyboard", async ({ page, api }) => {
	await deleteAllStreams(api);
	await createStream(api, { incoming_port: "9195" });
	await page.goto("/audit-log");
	const details = page.getByRole("button", { name: "View Details" }).first();
	await tabTo(page, details);
	await page.keyboard.press("Enter");
	await expect(details).toHaveAttribute("aria-expanded", "true");
	await expect(page.locator("[data-slot=collapsible-content]").first()).toBeVisible();
	await page.keyboard.press("Space");
	await expect(details).toHaveAttribute("aria-expanded", "false");
	await deleteAllStreams(api);
});

test("a folded sidebar keeps only its visible controls in the Tab order", async ({ page }) => {
	await page.goto("/nginx/proxy");
	const collapse = page.getByRole("button", { name: "Collapse sidebar" });
	await tabTo(page, collapse);
	await page.keyboard.press("Enter");
	const expand = page.getByRole("button", { name: "Expand sidebar" });
	await expect(expand).toBeFocused();
	await page.reload();
	await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
	const seen: string[] = [];
	for (let presses = 0; presses < 20; presses++) {
		await page.keyboard.press("Tab");
		const stop = await page.evaluate(() => {
			const element = document.activeElement as HTMLElement | null;
			if (!element || element === document.body) return { name: "", shown: true, outside: false, none: true };
			if (!element.closest("[data-slot=sidebar]")) return null;
			const rect = element.getBoundingClientRect();
			const style = getComputedStyle(element);
			return {
				name: element.getAttribute("aria-label") ?? element.textContent?.trim() ?? "",
				shown: rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && rect.left >= 0,
			};
		});
		if (!stop) break;
		if ("none" in stop) continue;
		seen.push(stop.name);
		expect(stop.shown, `${stop.name} can take focus while hidden`).toBe(true);
	}
	expect(seen.length).toBeGreaterThan(3);
	await tabTo(page, expand);
	await page.keyboard.press("Enter");
	await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeFocused();
});

test("quick search opens, goes to a page and gives focus back when closed", async ({ page }) => {
	await page.goto("/nginx/proxy");
	const search = page.getByRole("button", { name: "Help" });
	await tabTo(page, search);
	await page.keyboard.press("Control+k");
	const box = page.getByRole("combobox", { name: "Quick search" });
	await expect(box).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(box).toBeHidden();
	await focused(search);

	await page.keyboard.press("Control+k");
	await page.keyboard.type("Streams");
	await page.keyboard.press("ArrowDown");
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(/\/nginx\/stream$/);
});

test("the account popups open from the keyboard and give focus back", async ({ page }) => {
	await page.goto("/");
	const account = page.getByRole("button", { name: "Account" });
	for (const item of ["Edit Profile", "Change Password", "Two-Factor Auth"]) {
		await tabTo(page, account);
		await page.keyboard.press("Enter");
		const entry = page.getByRole("menuitem", { name: item });
		await tabTo(page, entry, "ArrowDown");
		await page.keyboard.press("Enter");
		const dialog = page.getByRole("dialog");
		await expect(dialog).toBeVisible();
		for (let presses = 0; presses < 8; presses++) {
			await pressAndStayIn(page, "Tab", "[role=dialog]");
		}
		await page.keyboard.press("Escape");
		await expect(dialog).toBeHidden();
		await focused(account);
	}
});

test("an edit popup opens from the row and gives focus back to Edit", async ({ page, api }) => {
	await createProxyHost(api, { domain_names: ["edit.example.com"] });
	await page.goto("/nginx/proxy");
	const edit = page.getByRole("button", { name: "Edit" });
	await tabTo(page, edit);
	await page.keyboard.press("Enter");
	const dialog = proxyHostDialog(page);
	await expect(dialog).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
	await focused(edit);
});

test("the certificate Add menu opens a popup that gives focus back to it", async ({ page }) => {
	await page.goto("/certificates");
	const add = page.getByRole("button", { name: "Add Certificate" }).first();
	await tabTo(page, add);
	await page.keyboard.press("Enter");
	const custom = page.getByRole("menuitem", { name: "Custom Certificate" });
	await tabTo(page, custom, "ArrowDown");
	await page.keyboard.press("Enter");
	const dialog = page.getByRole("dialog");
	await expect(dialog).toBeVisible();
	await pressAndStayIn(page, "Tab", "[role=dialog]");
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
	await focused(add);
});

test("the default-site choices move with the arrow keys", async ({ page }) => {
	await page.goto("/settings");
	const radios = page.getByRole("radio");
	const checked = page.getByRole("radio", { checked: true });
	await tabTo(page, checked);
	const start = await radios.evaluateAll((all) =>
		all.findIndex((radio) => radio.getAttribute("aria-checked") === "true"),
	);
	const step = start === 0 ? "ArrowDown" : "ArrowUp";
	await page.keyboard.press(step);
	await expect(radios.nth(start === 0 ? 1 : start - 1)).toBeChecked();
	await expect(radios.nth(start === 0 ? 1 : start - 1)).toBeFocused();
	await page.keyboard.press(step === "ArrowDown" ? "ArrowUp" : "ArrowDown");
	await expect(radios.nth(start)).toBeChecked();
});

test("a folded sidebar opens while it has focus, so Tab reaches the Hosts pages", async ({ page }) => {
	await page.goto("/");
	await tabTo(page, page.getByRole("button", { name: "Collapse sidebar" }));
	await page.keyboard.press("Enter");
	await page.reload();
	await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
	const streams = page.locator('[data-slot=sidebar] a[href="/nginx/stream"]');
	for (let presses = 0; presses < 20; presses++) {
		if (await streams.evaluate((element) => element === document.activeElement)) break;
		await page.keyboard.press("Tab");
		await page.waitForTimeout(250);
	}
	await expect(streams).toBeFocused();
	await expect(streams).toBeVisible();
	await expect.poll(async () => (await streams.boundingBox())?.width ?? 0).toBeGreaterThan(60);
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(/\/nginx\/stream$/);
	await tabTo(page, page.getByRole("button", { name: "Expand sidebar" }));
	await page.keyboard.press("Enter");
	await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible();
});
