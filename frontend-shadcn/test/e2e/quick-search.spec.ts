import type { Locator, Page } from "@playwright/test";
import {
	createDeadHost,
	createProxyHost,
	createRedirectionHost,
	createStream,
	createUser,
	deleteAllDeadHosts,
	deleteAllProxyHosts,
	deleteAllRedirectionHosts,
	deleteAllStreams,
	deleteUser,
	expect,
	test,
} from "./fixtures";
import { proxyHostDialog } from "./proxy-host-dialog";

test.beforeEach(async ({ api }) => deleteAllProxyHosts(api));

const popup = (page: Page) => page.getByRole("dialog", { name: "Quick search" });
const input = (page: Page) => popup(page).getByRole("combobox");
const option = (page: Page, name: string | RegExp, exact = true) => popup(page).getByRole("option", { name, exact });
const trigger = (page: Page) => page.getByRole("button", { name: "Quick search" });
const openWithKeys = async (page: Page) => {
	await expect(trigger(page)).toBeVisible();
	await page.keyboard.press("Control+k");
};

const allHidden = {
	proxy_hosts: "hidden",
	redirection_hosts: "hidden",
	dead_hosts: "hidden",
	streams: "hidden",
	access_lists: "hidden",
	certificates: "hidden",
} as const;

test("the sidebar box, Ctrl+K and Meta+K each open it", async ({ page }) => {
	await page.goto("/");
	await expect(trigger(page)).toBeVisible();
	await trigger(page).click();
	await expect(input(page)).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(popup(page)).toBeHidden();

	await page.evaluate(() => {
		const prevented: boolean[] = [];
		Object.assign(window, { prevented });
		window.addEventListener("keydown", (event) => {
			if (event.key === "k") prevented.push(event.defaultPrevented);
		});
	});
	await page.keyboard.press("Control+k");
	await expect(input(page)).toBeFocused();
	await page.keyboard.press("Control+k");
	await expect(popup(page)).toHaveCount(1);
	await expect(input(page)).toBeFocused();
	expect(await page.evaluate(() => (window as unknown as { prevented: boolean[] }).prevented)).toEqual([true, true]);
	await page.keyboard.press("Escape");
	await expect(popup(page)).toBeHidden();

	await page.keyboard.press("Meta+k");
	await expect(input(page)).toBeFocused();
});

test("a page name lists the page and Enter goes there", async ({ page }) => {
	await page.goto("/");
	await trigger(page).click();
	await input(page).fill("certif");
	await expect(option(page, "Certificates")).toBeVisible();
	await expect(option(page, "Users")).toHaveCount(0);
	await page.keyboard.press("Enter");
	await expect(popup(page)).toBeHidden();
	await expect(page).toHaveURL(/\/certificates$/);
});

test("finds a host by a second domain or by its destination and opens its edit popup", async ({ page, api }) => {
	await createProxyHost(api, {
		domain_names: ["main.example.com", "second.example.com"],
		forward_host: "10.0.0.77",
		forward_port: 8123,
	});
	await createProxyHost(api, { domain_names: ["other.example.com"], forward_host: "10.0.0.5" });
	await page.goto("/");

	await openWithKeys(page);
	await input(page).fill("second.example");
	await expect(option(page, /main\.example\.com/, false)).toBeVisible();
	await expect(option(page, /other\.example\.com/, false)).toHaveCount(0);
	await page.keyboard.press("Enter");
	const dialog = proxyHostDialog(page);
	await expect(dialog).toHaveAccessibleName("Edit Proxy Host");
	await expect(dialog).toContainText("main.example.com");
	await expect(page).toHaveURL(/\/nginx\/proxy$/);
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();

	await page.keyboard.press("Control+k");
	await input(page).fill("10.0.0.77");
	await expect(option(page, /main\.example\.com/, false)).toContainText("http://10.0.0.77:8123");
	await expect(option(page, /other\.example\.com/, false)).toHaveCount(0);
	await page.keyboard.press("Enter");
	await expect(dialog).toContainText("main.example.com");
});

test("Add proxy host opens the empty add popup", async ({ page }) => {
	await page.goto("/");
	await trigger(page).click();
	await input(page).fill("add proxy");
	await page.keyboard.press("Enter");
	const dialog = proxyHostDialog(page);
	await expect(dialog).toHaveAccessibleName("Add Proxy Host");
	await expect(dialog.getByLabel("Forward Hostname / IP / Path")).toHaveValue("");
	await expect(page).toHaveURL(/\/nginx\/proxy$/);
});

test("arrow keys move the highlight, and Escape closes and returns focus", async ({ page }) => {
	await page.goto("/");
	await trigger(page).click();
	await input(page).fill("s");
	const highlighted = popup(page).locator("[role=option][data-highlighted]");
	await expect(highlighted).toHaveCount(1);
	const first = await highlighted.textContent();
	await page.keyboard.press("ArrowDown");
	await expect(highlighted).toHaveCount(1);
	await expect(highlighted).not.toHaveText(first ?? "");
	await page.keyboard.press("ArrowUp");
	await expect(highlighted).toHaveText(first ?? "");
	await page.keyboard.press("Escape");
	await expect(popup(page)).toBeHidden();
	await expect(trigger(page)).toBeFocused();

	const theme = page.getByRole("button", { name: "Theme" });
	await theme.focus();
	await page.keyboard.press("Control+k");
	await expect(input(page)).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(popup(page)).toBeHidden();
	await expect(theme).toBeFocused();
});

test("offers only what the user may open", async ({ api, signInAs }) => {
	await createProxyHost(api, { domain_names: ["secret.example.com"] });
	const limited = await createUser(api, { ...allHidden });
	const viewer = await createUser(api, { ...allHidden, proxy_hosts: "view" });
	try {
		const hidden = await (await signInAs(limited)).newPage();
		await hidden.goto("/");
		await openWithKeys(hidden);
		await expect(option(hidden, "Dashboard")).toBeVisible();
		await expect(option(hidden, "Proxy Hosts")).toHaveCount(0);
		await expect(option(hidden, "Add Proxy Host")).toHaveCount(0);
		await input(hidden).fill("secret");
		await expect(popup(hidden)).toContainText("No results found");
		await expect(option(hidden, /secret/, false)).toHaveCount(0);

		const viewing = await (await signInAs(viewer)).newPage();
		await viewing.goto("/");
		await openWithKeys(viewing);
		await input(viewing).fill("proxy");
		await expect(option(viewing, "Proxy Hosts")).toBeVisible();
		await expect(option(viewing, "Add Proxy Host")).toHaveCount(0);
		await input(viewing).fill("secret");
		await expect(option(viewing, /secret\.example\.com/, false)).toBeVisible();
	} finally {
		await deleteUser(api, limited.id);
		await deleteUser(api, viewer.id);
	}
});

test("on a phone the box closes the menu and the popup fits the screen", async ({ page, api }) => {
	const domain = `${"a-very-long-subdomain-name-".repeat(6)}end.department.example.com`;
	await createProxyHost(api, { domain_names: [domain] });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/");
	await page.getByRole("button", { name: "Menu" }).click();
	await expect(page.getByRole("link", { name: "Certificates" })).toBeVisible();
	await trigger(page).click();
	await expect(popup(page)).toBeVisible();
	await expect(page.getByRole("link", { name: "Certificates" })).toBeHidden();
	await expect(input(page)).toBeFocused();
	await input(page).fill("a-very-long");
	await expect(option(page, new RegExp(domain.slice(0, 20)), false)).toBeVisible();

	const box = await popup(page).boundingBox();
	expect(box?.x).toBeGreaterThanOrEqual(16);
	expect(box?.y).toBeGreaterThanOrEqual(0);
	expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390 - 16);
	expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(844);
	const overflow = await page.evaluate(() => {
		const dialog = document.querySelector('[role="dialog"][data-open]') as HTMLElement;
		return {
			dialog: dialog.scrollWidth - dialog.clientWidth,
			inside: [...dialog.querySelectorAll<HTMLElement>("*")]
				.filter((el) => !el.matches(".sr-only, [aria-hidden=true]") && el.scrollWidth > el.clientWidth + 1)
				.map((el) => el.outerHTML.slice(0, 120)),
			page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
	expect(overflow).toEqual({ dialog: 0, inside: [], page: 0 });
});

test.describe("Cloudflare's sizes in the dark theme", () => {
	test.use({ viewport: { width: 1920, height: 983 }, colorScheme: "dark" });

	const rect = async (locator: Locator) => {
		const r = await locator.boundingBox();
		return (
			r && { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }
		);
	};

	test("the sidebar box: 32px tall, 16px in, 13px under the top bar, card fill and a grey ring", async ({ page }) => {
		await page.goto("/");
		const box = trigger(page);
		expect(await rect(box)).toEqual({ x: 16, y: 71, width: 227, height: 32 });
		await expect(box).toHaveCSS("background-color", "rgb(15, 15, 15)");
		await expect(box).toHaveCSS("border-radius", "8px");
		await expect(box).toHaveCSS("font-size", "13px");
		await expect(box).toHaveCSS("color", "rgb(245, 245, 245)");
		await expect(box.locator("kbd")).toHaveCSS("font-size", "12px");
		const firstRow = page.getByRole("navigation", { name: "Menu" }).getByRole("link").first();
		expect((await rect(firstRow))?.y).toBe(71 + 32 + 12);
	});

	test("the popup: 672px wide, 98px from the top, 47px input row, 36px rows and a key hint footer", async ({
		page,
		api,
	}) => {
		await createProxyHost(api, { domain_names: ["app.example.com"], forward_host: "10.0.0.5" });
		await page.goto("/");
		await openWithKeys(page);
		expect(await rect(popup(page))).toMatchObject({ y: 98, width: 672 });
		await expect(popup(page)).toHaveCSS("border-radius", "8px");
		expect((await rect(input(page).locator("xpath=..")))?.height).toBe(47);
		await expect(input(page)).toHaveCSS("font-size", "14px");
		await expect(popup(page).locator("kbd", { hasText: "Esc" })).toBeVisible();
		const first = popup(page).getByRole("option").first();
		expect((await rect(first))?.height).toBe(36);
		await expect(first).toHaveCSS("background-color", "rgb(38, 38, 38)");
		await expect(first).toHaveCSS("border-radius", "8px");
		const heading = popup(page).getByText("Pages", { exact: true });
		await expect(heading).toHaveCSS("font-size", "12px");
		await expect(heading).toHaveCSS("font-weight", "600");
		await input(page).fill("app.example");
		await expect(popup(page).getByRole("option").first()).toContainText("http://10.0.0.5:5678");
		const footer = popup(page).getByText("to navigate");
		await expect(footer).toBeVisible();
		await expect(popup(page).getByText("to select")).toBeVisible();
	});
});

test("Ctrl+K does nothing while a popup is open, so unsaved edits stay", async ({ page, api }) => {
	await createProxyHost(api, { domain_names: ["a.example.com"] });
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Add Proxy Host" }).first().click();
	const dialog = proxyHostDialog(page);
	await dialog.getByLabel("Forward Hostname / IP").fill("10.0.0.5");
	await page.keyboard.press("Control+k");
	await page.waitForTimeout(300);
	await expect(popup(page)).toBeHidden();
	await expect(dialog.getByLabel("Forward Hostname / IP")).toHaveValue("10.0.0.5");
});

test("finds a redirection host by its destination and opens its edit popup, if the user may see them", async ({
	page,
	api,
	signInAs,
}) => {
	await deleteAllRedirectionHosts(api);
	await createRedirectionHost(api, {
		domain_names: ["shop.old.example.com"],
		forward_domain_name: "store.example.com",
	});
	try {
		await page.goto("/");
		await openWithKeys(page);
		await input(page).fill("store.example");
		await expect(option(page, /shop\.old\.example\.com/, false)).toContainText("store.example.com");
		await page.keyboard.press("Enter");
		const dialog = page.getByRole("dialog", { name: "Edit Redirection Host" });
		await expect(dialog.getByLabel("Forward Domain")).toHaveValue("store.example.com");
		await expect(page).toHaveURL(/\/nginx\/redirection$/);

		const user = await createUser(api, { ...allHidden, proxy_hosts: "view" });
		try {
			const limited = await (await signInAs(user)).newPage();
			await limited.goto("/");
			await openWithKeys(limited);
			await input(limited).fill("store.example");
			await expect(popup(limited)).toContainText("No results found");
		} finally {
			await deleteUser(api, user.id);
		}
	} finally {
		await deleteAllRedirectionHosts(api);
	}
});

test("finds a 404 host by its domain and opens its edit popup, if the user may see them", async ({
	page,
	api,
	signInAs,
}) => {
	await deleteAllDeadHosts(api);
	await createDeadHost(api, { domain_names: ["shop.gone.example.com"] });
	try {
		await page.goto("/");
		await openWithKeys(page);
		await input(page).fill("shop.gone");
		await expect(option(page, /shop\.gone\.example\.com/, false)).toBeVisible();
		await page.keyboard.press("Enter");
		await expect(page.getByRole("dialog", { name: "Edit 404 Host" })).toContainText("shop.gone.example.com");
		await expect(page).toHaveURL(/\/nginx\/404$/);

		const user = await createUser(api, { ...allHidden, proxy_hosts: "view" });
		try {
			const limited = await (await signInAs(user)).newPage();
			await limited.goto("/");
			await openWithKeys(limited);
			await input(limited).fill("shop.gone");
			await expect(popup(limited)).toContainText("No results found");
		} finally {
			await deleteUser(api, user.id);
		}
	} finally {
		await deleteAllDeadHosts(api);
	}
});

test("finds a stream by its description or destination and opens its edit popup, if the user may see them", async ({
	page,
	api,
	signInAs,
}) => {
	await deleteAllStreams(api);
	await createStream(api, { incoming_port: "9110", forwarding_host: "10.0.0.9", npmplus_description: "Game server" });
	try {
		await page.goto("/");
		await openWithKeys(page);
		await input(page).fill("game serv");
		await expect(option(page, /Incoming Port 9110 · Game server/, false)).toContainText("10.0.0.9:9101");
		await input(page).fill("10.0.0.9");
		await page.keyboard.press("Enter");
		const dialog = page.getByRole("dialog", { name: "Edit Stream" });
		await expect(dialog.getByLabel("Incoming Port")).toHaveValue("9110");
		await expect(page).toHaveURL(/\/nginx\/stream$/);

		const user = await createUser(api, { ...allHidden, proxy_hosts: "view" });
		try {
			const limited = await (await signInAs(user)).newPage();
			await limited.goto("/");
			await openWithKeys(limited);
			await input(limited).fill("game serv");
			await expect(popup(limited)).toContainText("No results found");
		} finally {
			await deleteUser(api, user.id);
		}
	} finally {
		await deleteAllStreams(api);
	}
});
