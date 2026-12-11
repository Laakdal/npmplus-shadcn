import de from "../../src/locale/src/de.json" with { type: "json" };
import { createUser, deleteUser, expect, test } from "./fixtures";

test("sidebar reaches a nested page and marks it current", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("link", { name: "Proxy Hosts" }).click();
	await expect(page).toHaveURL(/\/nginx\/proxy$/);
	await expect(page.getByRole("link", { name: "Proxy Hosts" })).toHaveAttribute("aria-current", "page");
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
		await expect(page.getByRole("link", { name: "Proxy Hosts" })).toBeVisible();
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

test("every language has its flag, and the list has a thin scrollbar", async ({ page }) => {
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Language" }).click();
	const items = page.getByRole("menuitemradio");
	await expect(items.first()).toBeVisible();
	for (const item of await items.all()) {
		await expect(item.locator(".tabler-icon-world"), `${await item.textContent()} shows a globe`).toHaveCount(0);
	}
	const menu = page.getByRole("menu");
	expect(await menu.evaluate((element) => getComputedStyle(element).scrollbarWidth)).toBe("thin");
});
