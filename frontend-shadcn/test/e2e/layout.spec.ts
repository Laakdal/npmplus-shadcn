import de from "../../src/locale/src/de.json" with { type: "json" };
import { createProxyHost, createUser, deleteAllProxyHosts, deleteUser, expect, test } from "./fixtures";

test("sidebar reaches a nested page and marks it current", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("link", { name: "Proxy Hosts", exact: true }).click();
	await expect(page).toHaveURL(/\/nginx\/proxy$/);
	await expect(page.getByRole("link", { name: "Proxy Hosts", exact: true })).toHaveAttribute("aria-current", "page");
	await expect(page.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
});

test("dark by default, and light is remembered", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/");
	await expect(page.locator("html")).toHaveClass(/dark/);
	await page.getByRole("button", { name: "Theme" }).click();
	await page.reload();
	await expect(page.locator("html")).not.toHaveClass(/dark/);
});

test("phone menu opens, navigates and closes", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/");
	await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Certificates" })).toBeHidden();
	await page.getByRole("button", { name: "Menu" }).click();
	await page.getByRole("link", { name: "Certificates" }).click();
	await expect(page).toHaveURL(/\/certificates$/);
	await expect(page.getByRole("link", { name: "Certificates" })).toBeHidden();
});

test("language is remembered", async ({ page }) => {
	const translated = de.certificates.defaultMessage;
	expect(translated).not.toBe("Certificates");
	await page.goto("/");
	await page.getByRole("button", { name: "Language" }).click();
	await page.getByRole("menuitemradio", { name: "Deutsch" }).click();
	await expect(page.getByRole("link", { name: translated })).toBeVisible();
	await page.reload();
	await expect(page.getByRole("link", { name: translated })).toBeVisible();
});

test("standard user sees only allowed sections", async ({ api, signInAs }) => {
	const user = await createUser(api, {
		proxy_hosts: "view",
		redirection_hosts: "hidden",
		dead_hosts: "hidden",
		streams: "hidden",
		access_lists: "hidden",
		certificates: "hidden",
	});
	try {
		const context = await signInAs(user);
		const page = await context.newPage();
		await page.goto("/");
		await expect(page.getByRole("link", { name: "Proxy Hosts", exact: true })).toBeVisible();
		await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
		for (const name of ["Redirection Hosts", "Streams", "Certificates", "Users", "Settings"]) {
			await expect(page.getByRole("link", { name })).toBeHidden();
		}
	} finally {
		await deleteUser(api, user.id);
	}
});

test("footer shows version and update notice", async ({ page }) => {
	await page.route("**/api/version/check", (route) =>
		route.fulfill({ json: { current: "2026-12-09-r2", latest: "2099-01-01-r1", update_available: true } }),
	);
	await page.goto("/");
	const footer = page.getByRole("contentinfo");
	await expect(footer.getByRole("link", { name: "2026-12-09-r2" })).toBeVisible();
	await expect(footer.getByRole("link", { name: "2099-01-01-r1" })).toBeVisible();
});

test("footer is a bar like Cloudflare's: bordered, centred links split by lines, licence last", async ({ page }) => {
	await page.goto("/");
	const footer = page.getByRole("contentinfo");
	const box = await footer.boundingBox();
	const header = await page.getByRole("banner").boundingBox();
	expect(box?.height).toBe(48);
	expect(box?.x).toBe(header?.x);
	expect(box?.width).toBe(header?.width);
	expect((box?.y ?? 0) + (box?.height ?? 0)).toBe(page.viewportSize()?.height);
	await expect(footer).toHaveCSS("border-top-width", "1px");
	const items = footer.getByRole("listitem");
	await expect(items.nth(1)).toHaveCSS("border-left-width", "1px");
	await expect(items.first()).toHaveCSS("border-left-width", "0px");
	await expect(items.first().getByRole("link")).toHaveCSS("font-size", "13px");
	expect((await footer.innerText()).trim()).toMatch(/AGPL-3\.0 \(and MIT\)$/);
	const first = await items.first().boundingBox();
	const last = await footer.getByText(/AGPL-3\.0/).boundingBox();
	const left = (first?.x ?? 0) - (box?.x ?? 0);
	const right = (box?.x ?? 0) + (box?.width ?? 0) - ((last?.x ?? 0) + (last?.width ?? 0));
	expect(Math.abs(left - right)).toBeLessThan(2);
});

test("on phones the footer wraps without dividers at the start of a line", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 800 });
	await page.goto("/");
	const items = page.getByRole("contentinfo").getByRole("listitem");
	for (const item of await items.all()) await expect(item).toHaveCSS("border-left-width", "0px");
});

test("menu rows have Cloudflare's measured sizes", async ({ page }) => {
	await page.setViewportSize({ width: 1920, height: 983 });
	await page.goto("/nginx/proxy");
	const nav = page.getByRole("navigation");
	const top = nav.getByRole("link", { name: "Dashboard" });
	const box = (locator: import("@playwright/test").Locator) =>
		locator.boundingBox().then((b) => b && [Math.round(b.x), Math.round(b.width), Math.round(b.height)]);
	expect(await box(top)).toEqual([14, 231, 34]);
	await expect(top).toHaveCSS("border-radius", "8px");
	await expect(top).toHaveCSS("gap", "10px");
	await expect(top).toHaveCSS("font-size", "13px");
	await expect(top).toHaveCSS("font-weight", "500");
	const sub = nav.getByRole("link", { name: "Proxy Hosts" });
	expect(await box(sub)).toEqual([42, 203, 34]);
	await expect(sub).toHaveCSS("background-color", "rgb(23, 23, 23)");
	const chevron = nav.getByRole("button", { name: "Hosts" }).locator("svg").last();
	expect(await box(chevron)).toEqual([expect.any(Number), 12, 12]);
	const line = await sub.locator("xpath=ancestor::ul[1]").evaluate((list) => {
		const rect = list.getBoundingClientRect();
		return Math.round(rect.x);
	});
	expect(line).toBe(33);
});

test("long menu names wrap instead of being cut off", async ({ page }) => {
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Language" }).click();
	await page.getByRole("menuitemradio", { name: "Português (Europeu)" }).click();
	const accessLists = page.getByRole("navigation").getByRole("link", { name: "Listas de Controlo de Acesso (ACL)" });
	await expect(accessLists).toBeVisible();
	const label = accessLists.locator("span").last();
	expect(await label.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
	expect((await accessLists.boundingBox())?.height).toBeGreaterThan(34);
});

test("every language has its flag, and the list has a thin scrollbar without arrows", async ({ page }) => {
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Language" }).click();
	const items = page.getByRole("menuitemradio");
	await expect(items.first()).toBeVisible();
	for (const item of await items.all()) {
		await expect(item.locator(".tabler-icon-world"), `${await item.textContent()} shows a globe`).toHaveCount(0);
	}
	const menu = page.getByRole("menu");
	expect(await menu.evaluate((element) => getComputedStyle(element, "::-webkit-scrollbar").width)).toBe("10px");
	expect(await menu.evaluate((element) => getComputedStyle(element, "::-webkit-scrollbar-button").display)).toBe(
		"none",
	);
});

test.describe("on a full-height desktop", () => {
	test.use({ viewport: { width: 1920, height: 983 } });

	test("the language menu shows every language on one line, without scrolling", async ({ page }) => {
		await page.goto("/nginx/proxy");
		await page.getByRole("button", { name: "Language" }).click();
		const menu = page.getByRole("menu");
		const items = menu.getByRole("menuitemradio");
		await expect(items.first()).toBeVisible();
		expect(await menu.evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(true);
		for (const item of await items.all()) {
			expect((await item.boundingBox())?.height, `${await item.textContent()} wraps`).toBeCloseTo(33, 0);
		}
	});

	test("footer links show the same focus ring as buttons", async ({ page }) => {
		await page.goto("/nginx/proxy");
		const link = page.getByRole("contentinfo").getByRole("link").first();
		await link.focus();
		await expect(link).toHaveCSS("box-shadow", / 0px 0px 0px 2px/);
	});
});

test("no footer line starts with a divider, from narrow desktops up", async ({ page }) => {
	await page.route("**/api/version/check", (route) =>
		route.fulfill({ json: { current: "2026-12-09-r2", latest: "2026-12-31-r9", updateAvailable: true } }),
	);
	for (const width of [1024, 1100, 1280, 1440]) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto("/nginx/proxy");
		const items = page.getByRole("contentinfo").getByRole("listitem");
		await expect(items.first()).toBeVisible();
		const starts = await items.evaluateAll((list: HTMLElement[]) =>
			list
				.filter((item, index) => index === 0 || item.offsetTop > list[index - 1].offsetTop)
				.map((item) => getComputedStyle(item).borderLeftWidth),
		);
		expect(starts, `at ${width}px`).toEqual(starts.map(() => "0px"));
	}
});

test("switching theme changes the whole page in one frame, with nothing fading behind, like Cloudflare", async ({
	page,
	api,
}) => {
	await deleteAllProxyHosts(api);
	await createProxyHost(api);
	await page.goto("/nginx/proxy");
	await page.getByRole("table").waitFor();
	const after = await page.getByRole("button", { name: "Theme" }).evaluate(async (button) => {
		(button as HTMLButtonElement).click();
		await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
		return {
			dark: document.documentElement.classList.contains("dark"),
			fading: document.getAnimations().map((animation) => animation.constructor.name),
		};
	});
	expect(after).toEqual({ dark: false, fading: [] });
});

test("footer links on a phone are at least 24px tall to tap", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/nginx/proxy");
	const links = page.getByRole("contentinfo").getByRole("link");
	await expect(links.first()).toBeVisible();
	for (const link of await links.all()) {
		expect((await link.boundingBox())?.height, (await link.textContent()) ?? "").toBeGreaterThanOrEqual(24);
	}
});
