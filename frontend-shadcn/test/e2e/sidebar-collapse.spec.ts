import type { Page } from "@playwright/test";
import { createUser, deleteUser, expect, test } from "./fixtures";

test.use({ viewport: { width: 1920, height: 983 }, colorScheme: "dark" });

const container = (page: Page) => page.locator('[data-slot="sidebar-container"]');
const sidebarFooter = (page: Page) => page.locator('[data-slot="sidebar-footer"]');
const collapse = (page: Page) => page.getByRole("button", { name: "Collapse sidebar" });
const expand = (page: Page) => page.getByRole("button", { name: "Expand sidebar" });
const nav = (page: Page) => page.getByRole("navigation", { name: "Menu" });
const tip = (page: Page, name?: string) =>
	page.locator('[data-slot="tooltip-content"]').filter(name ? { hasText: name } : {});
const popup = (page: Page) => page.getByRole("dialog", { name: "Quick search" });

const widthOf = async (page: Page) => (await container(page).boundingBox())?.width;

const collapsed = async (page: Page) => {
	await page.goto("/");
	await collapse(page).click();
	await expect(expand(page)).toBeVisible();
	await expect.poll(() => widthOf(page)).toBe(56);
};

test("the button collapses the sidebar to a 56px rail of 34px items and expands it again", async ({ page }) => {
	await page.goto("/");
	await expect.poll(() => widthOf(page)).toBe(260);
	const before = await page.getByRole("main").boundingBox();

	await collapse(page).click();
	await expect(expand(page)).toBeVisible();
	await expect.poll(() => widthOf(page)).toBe(56);
	await expect.poll(async () => (await page.getByRole("main").boundingBox())?.x).toBeLessThan(before?.x ?? 0);

	for (const name of ["Dashboard", "Hosts", "Access Lists", "Certificates", "Users", "Audit Log", "Settings"]) {
		const row = nav(page).getByRole(name === "Hosts" ? "button" : "link", { name });
		const box = await row.boundingBox();
		expect(box, name).toMatchObject({ x: 11, width: 34, height: 34 });
		const label = await row.evaluate((el) => {
			const span = el.querySelector("span");
			return span ? span.getBoundingClientRect().width : 0;
		});
		expect(label, `${name} label`).toBeLessThanOrEqual(1);
		await expect(row).toHaveCSS("border-top-left-radius", "8px");
	}
	const icon = await nav(page).getByRole("link", { name: "Dashboard" }).locator("svg").boundingBox();
	expect(icon).toMatchObject({ x: 20, width: 16, height: 16 });

	await expand(page).click();
	await expect(collapse(page)).toBeVisible();
	await expect.poll(() => widthOf(page)).toBe(260);
	await expect(nav(page).getByRole("link", { name: "Dashboard" })).toContainText("Dashboard");
});

test("the footer row holds the button, lines up with the page footer and centres when collapsed", async ({ page }) => {
	await page.goto("/");
	const footer = sidebarFooter(page);
	const row = await footer.boundingBox();
	const page_footer = await page.getByRole("contentinfo").boundingBox();
	expect(row?.height).toBe(48);
	expect(row?.y).toBe(page_footer?.y);
	await expect(footer).toHaveCSS("border-top-width", "1px");
	const button = await collapse(page).boundingBox();
	expect(button).toMatchObject({ x: 16, width: 34, height: 34 });
	await expect(collapse(page)).toHaveAccessibleName("Collapse sidebar");

	await collapse(page).click();
	await expect.poll(async () => (await expand(page).boundingBox())?.x).toBe(11);
	await expect(expand(page)).toHaveAccessibleName("Expand sidebar");
	expect(await expand(page).boundingBox()).toMatchObject({ width: 34, height: 34 });
});

test("the choice survives a reload", async ({ page }) => {
	await collapsed(page);
	expect(await page.evaluate(() => localStorage.getItem("npmplus-sidebar"))).toBe("collapsed");
	await page.reload();
	await expect(expand(page)).toBeVisible();
	await expect.poll(() => widthOf(page)).toBe(56);

	await expand(page).click();
	await expect.poll(() => widthOf(page)).toBe(260);
	await page.reload();
	await expect(collapse(page)).toBeVisible();
	await expect.poll(() => widthOf(page)).toBe(260);
});

test("an item shows its name on hover and on focus, and a click navigates", async ({ page }) => {
	await collapsed(page);
	const link = nav(page).getByRole("link", { name: "Certificates" });
	await link.hover();
	await expect(tip(page, "Certificates")).toBeVisible();
	await page.mouse.move(900, 500);
	await expect(tip(page)).toHaveCount(0);

	await nav(page).getByRole("link", { name: "Users" }).focus();
	await page.keyboard.press("Shift+Tab");
	await page.keyboard.press("Tab");
	await expect(tip(page, "Users")).toBeVisible();

	await link.click();
	await expect(page).toHaveURL(/\/certificates$/);
});

test("the Hosts icon opens a menu of its pages", async ({ page }) => {
	await collapsed(page);
	await nav(page).getByRole("button", { name: "Hosts" }).click();
	for (const name of ["Proxy Hosts", "Redirection Hosts", "Streams", "404 Hosts"]) {
		await expect(page.getByRole("menuitem", { name })).toBeVisible();
	}
	await page.getByRole("menuitem", { name: "Proxy Hosts" }).click();
	await expect(page).toHaveURL(/\/nginx\/proxy$/);
	await expect(page.getByRole("menu")).toHaveCount(0);
	await expect(nav(page).getByRole("button", { name: "Hosts" })).toHaveAttribute("data-active", "");
});

test("the Hosts menu leaves out pages the user cannot see", async ({ api, signInAs }) => {
	const user = await createUser(api, {
		proxy_hosts: "hidden",
		redirection_hosts: "view",
		dead_hosts: "view",
		streams: "hidden",
		access_lists: "hidden",
		certificates: "hidden",
	});
	try {
		const context = await signInAs(user);
		const limited = await context.newPage();
		await limited.setViewportSize({ width: 1920, height: 983 });
		await limited.goto("/");
		await collapse(limited).click();
		await expect(expand(limited)).toBeVisible();
		await nav(limited).getByRole("button", { name: "Hosts" }).click();
		await expect(limited.getByRole("menuitem", { name: "Redirection Hosts" })).toBeVisible();
		await expect(limited.getByRole("menuitem", { name: "404 Hosts" })).toBeVisible();
		await expect(limited.getByRole("menuitem", { name: "Proxy Hosts" })).toHaveCount(0);
		await expect(limited.getByRole("menuitem", { name: "Streams" })).toHaveCount(0);
	} finally {
		await deleteUser(api, user.id);
	}
});

test("the search icon button opens quick search, and Ctrl+K still does", async ({ page }) => {
	await collapsed(page);
	const button = page.getByRole("button", { name: "Quick search" });
	expect(await button.boundingBox()).toMatchObject({ x: 11, width: 34, height: 34 });
	await expect(button.locator("kbd")).toBeHidden();
	await button.hover();
	await expect(tip(page, "Quick search")).toBeVisible();
	await button.click();
	await expect(popup(page)).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(popup(page)).toBeHidden();
	await page.keyboard.press("Control+k");
	await expect(popup(page)).toBeVisible();
});

test("the logo shows the mark only and still goes home", async ({ page }) => {
	await page.goto("/certificates");
	await collapse(page).click();
	await expect.poll(() => widthOf(page)).toBe(56);
	const logo = container(page).getByRole("link", { name: "NPMplus" });
	await expect(container(page).getByText("NPMplus", { exact: true })).toBeHidden();
	const mark = await logo.locator("img").boundingBox();
	expect((mark?.x ?? 0) + (mark?.width ?? 0) / 2).toBeCloseTo(27.5, 0);
	await logo.click();
	await expect(page).toHaveURL(/\/$/);
});

test("Ctrl+B leaves the sidebar alone and is not cancelled", async ({ page }) => {
	await page.addInitScript(() => {
		const seen: KeyboardEvent[] = [];
		Object.assign(window, { seen });
		window.addEventListener("keydown", (event) => seen.push(event), true);
	});
	await page.goto("/");
	await expect.poll(() => widthOf(page)).toBe(260);
	await page.keyboard.press("Control+b");
	await page.keyboard.press("Meta+b");
	await page.waitForTimeout(400);
	expect(await widthOf(page)).toBe(260);
	await expect(collapse(page)).toBeVisible();
	const prevented = await page.evaluate(() =>
		(window as unknown as { seen: KeyboardEvent[] }).seen
			.filter((event) => event.key === "b")
			.map((event) => event.defaultPrevented),
	);
	expect(prevented).toEqual([false, false]);
});

test.describe("on a phone", () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test("the sheet keeps full labels even when the choice is collapsed", async ({ page }) => {
		await page.addInitScript(() => localStorage.setItem("npmplus-sidebar", "collapsed"));
		await page.goto("/");
		await expect(collapse(page)).toHaveCount(0);
		await expect(expand(page)).toHaveCount(0);
		await page.getByRole("button", { name: "Menu" }).click();
		const sheet = page.getByRole("dialog");
		await expect(sheet.getByRole("link", { name: "Certificates" })).toBeVisible();
		await expect(sheet.getByRole("link", { name: "Certificates" })).toContainText("Certificates");
		await expect(sheet.getByRole("button", { name: "Hosts" })).toContainText("Hosts");
		await expect(sheet.getByRole("button", { name: "Quick search" })).toContainText("Quick search");
		await expect(sheet.getByRole("button", { name: /sidebar/i })).toHaveCount(0);
		expect((await sheet.getByRole("link", { name: "Certificates" }).boundingBox())?.width).toBeGreaterThan(100);
	});
});
