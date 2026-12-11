import type { Locator } from "@playwright/test";
import { createProxyHost, deleteAllProxyHosts, expect, test } from "./fixtures";

// Sizes and colours read from the Cloudflare dashboard in its dark theme at 1920 by 983.
test.use({ viewport: { width: 1920, height: 983 }, colorScheme: "dark" });

const box = async (locator: Locator) => {
	const rect = await locator.boundingBox();
	return rect && { x: Math.round(rect.x), y: Math.round(rect.y), height: Math.round(rect.height) };
};

test.beforeEach(async ({ api, page }) => {
	await deleteAllProxyHosts(api);
	await createProxyHost(api);
	await page.goto("/nginx/proxy");
	await expect(page.getByRole("table")).toBeVisible();
});

test("page frame: 58px top bar, 32px page edges, 30px title", async ({ page }) => {
	await expect(page.locator("body")).toHaveCSS("background-color", "rgb(3, 3, 3)");
	expect((await box(page.getByRole("banner")))?.height).toBe(58);
	const title = page.getByRole("heading", { level: 1 });
	expect(await box(title)).toMatchObject({ x: 292, y: 90 });
	await expect(title).toHaveCSS("font-size", "30px");
	await expect(title).toHaveCSS("line-height", "36px");
});

test("buttons: 36px, 12px sides, 10px beside an icon, Cloudflare's blue and grey", async ({ page }) => {
	const add = page.getByRole("button", { name: "Add Proxy Host" });
	expect((await box(add))?.height).toBe(36);
	await expect(add).toHaveCSS("border-radius", "8px");
	await expect(add).toHaveCSS("padding-left", "10px");
	await expect(add).toHaveCSS("padding-right", "12px");
	await expect(add).toHaveCSS("background-color", "rgb(84, 145, 246)");
	const help = page.getByRole("button", { name: "Help" });
	expect((await box(help))?.height).toBe(36);
	await expect(help).toHaveCSS("background-color", "rgb(15, 15, 15)");
	await expect(help).toHaveCSS("border-top-color", "rgb(51, 51, 51)");
});

test("search box: filled, with a #333 edge", async ({ page }) => {
	const search = page.locator("[data-slot=input-group]").first();
	await expect(search).toHaveCSS("background-color", "rgb(23, 23, 23)");
	await expect(search).toHaveCSS("border-top-color", "rgb(51, 51, 51)");
});

test("dropdown menus: 6px padding, 33px rows, #171717 fill with a #333 edge, 8px below the button", async ({ page }) => {
	const account = page.getByRole("button", { name: "Account" });
	await account.click();
	const menu = page.getByRole("menu");
	await expect(menu).toHaveCSS("background-color", "rgb(23, 23, 23)");
	await expect(menu).toHaveCSS("padding-top", "6px");
	await expect(menu).toHaveCSS("box-shadow", /rgb\(51, 51, 51\) 0px 0px 0px 1px/);
	const buttonBottom = await account.evaluate((e) => Math.round(e.getBoundingClientRect().bottom));
	expect((await box(menu))!.y - buttonBottom).toBe(8);
	const item = menu.getByRole("menuitem").first();
	await item.hover();
	expect((await box(item))?.height).toBe(33);
	await expect(item).toHaveCSS("padding-left", "8px");
	await expect(item).toHaveCSS("column-gap", "8px");
	await expect(item).toHaveCSS("background-color", "rgb(38, 38, 38)");
	const line = menu.getByRole("separator");
	await expect(line).toHaveCSS("background-color", "rgb(38, 38, 38)");
	await expect(line).toHaveCSS("margin-left", "-6px");
});

test("table: 12px cell sides, bold white headings, #262626 row lines, #333 frame", async ({ page }) => {
	const table = page.getByRole("table");
	const frame = table.locator("xpath=ancestor::div[contains(@class,'rounded-lg')][1]");
	await expect(frame).toHaveCSS("border-top-color", "rgb(51, 51, 51)");
	await expect(frame).toHaveCSS("border-radius", "8px");
	await expect(frame).toHaveCSS("background-color", "rgb(15, 15, 15)");
	const heading = table.getByRole("columnheader").first();
	expect((await box(heading))?.height).toBe(40);
	await expect(heading).toHaveCSS("padding-left", "12px");
	const sort = heading.getByRole("button");
	await expect(sort).toHaveCSS("font-weight", "600");
	await expect(sort).toHaveCSS("color", "rgb(245, 245, 245)");
	const row = table.getByRole("row").nth(1);
	await expect(row.getByRole("cell").first()).toHaveCSS("padding-left", "12px");
	await expect(table.getByRole("row").first()).toHaveCSS("border-bottom-color", "rgb(38, 38, 38)");
});
