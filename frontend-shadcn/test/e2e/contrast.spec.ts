import type { Page } from "@playwright/test";
import { createProxyHost, deleteAllProxyHosts, expect, test } from "./fixtures";
import { cardHeader, cardPanel, openCard, openNew } from "./proxy-host-dialog";

const edge = { light: "rgb(138, 138, 138)", dark: "rgb(107, 107, 107)" };
const fieldEdge = { light: "oklch(0.145 0 0 / 0.1)", dark: "rgb(51, 51, 51)" };

async function useTheme(page: Page, theme: "light" | "dark") {
	await page.addInitScript((value) => localStorage.setItem("npmplus-theme", value), theme);
}

test("light mode uses Cloudflare's greys", async ({ page }) => {
	await useTheme(page, "light");
	await page.goto("/nginx/proxy");
	await expect(page.locator("body")).toHaveCSS("background-color", "rgb(251, 251, 251)");
	await expect(page.locator("body")).toHaveCSS("color", "rgb(23, 23, 23)");
});

for (const [theme, colours] of Object.entries({
	light: {
		top: "57, 133, 255",
		bottom: "12, 111, 255",
		line: "97, 158, 255",
		edge: "4, 94, 222",
		hover: "92, 155, 255",
	},
	dark: {
		top: "42, 118, 240",
		bottom: "0, 90, 235",
		line: "84, 145, 246",
		edge: "0, 77, 204",
		hover: "79, 142, 245",
	},
}) as ["light" | "dark", Record<string, string>][]) {
	test(`${theme}: blue buttons use Cloudflare's gradient and a 1px edge, and hovering lightens the top`, async ({
		page,
	}) => {
		await useTheme(page, theme);
		await page.goto("/nginx/proxy");
		const add = page.getByRole("button", { name: "Add Proxy Host" }).first();
		await expect(add).toHaveCSS("border-top-width", "0px");
		await expect(add).toHaveCSS("height", "36px");
		await expect(add).toHaveCSS(
			"background-image",
			new RegExp(`rgb\\(${colours.top}\\) 0%, rgb\\(${colours.bottom}\\) 100%`),
		);
		const shadow = await add.evaluate((element) => getComputedStyle(element).boxShadow);
		expect(shadow).toContain(`rgb(${colours.line}) 0px 1px 0px 0px inset`);
		expect(shadow).toContain(`rgb(${colours.edge}) 0px 0px 0px 1px`);
		await add.hover();
		await expect(add).toHaveCSS(
			"background-image",
			new RegExp(`rgb\\(${colours.hover}\\) 0%, rgb\\(${colours.bottom}\\) 100%`),
		);
	});
}

for (const theme of ["light", "dark"] as const) {
	test(`${theme}: text boxes have Cloudflare's faint edges, and off switches stand out at 3:1`, async ({ page }) => {
		await useTheme(page, theme);
		const dialog = await openNew(page);
		await expect(dialog.getByLabel("Forward Port")).toHaveCSS("border-top-color", fieldEdge[theme]);
		await expect(dialog.getByLabel("Scheme")).toHaveCSS("border-top-color", fieldEdge[theme]);
		await openCard(dialog, "Options");
		const off = dialog.locator('[role=switch][aria-checked="false"]').first();
		await expect(off).toHaveCSS("background-color", edge[theme]);
		await openCard(dialog, "TLS");
		await expect(dialog.getByLabel("TLS Certificate", { exact: true })).toHaveCSS(
			"border-top-color",
			fieldEdge[theme],
		);
	});
}

test("focusing a text box that shows an error makes its ring stronger", async ({ page }) => {
	const dialog = await openNew(page);
	const port = dialog.getByLabel("Forward Port");
	await port.fill("70000");
	await port.blur();
	await expect(port).toHaveAttribute("aria-invalid", "true");
	const resting = await port.evaluate((element) => getComputedStyle(element).boxShadow);
	await port.focus();
	await expect.poll(() => port.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe(resting);
});

test("the popup's card headers fit a 360px phone without spilling over", async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 740 });
	const dialog = await openNew(page);
	await openCard(dialog, "Options");
	for (const title of [/^Options/, /^TLS/, /^Custom Locations/, /^Advanced/])
		await expect(cardHeader(dialog, title)).toBeVisible();
	const headers = dialog.locator("[data-slot=collapsible-trigger]");
	// Polled, because the popup and the card may still be sliding open.
	for (const header of await headers.all())
		await expect.poll(() => header.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});

test("every dropdown in the popup has Cloudflare's up-and-down arrow", async ({ page }) => {
	const dialog = await openNew(page);
	await expect(dialog.getByLabel("Scheme").locator("svg.tabler-icon-selector")).toHaveCount(1);
	await openCard(dialog, "TLS");
	const panel = cardPanel(dialog, /^TLS/);
	await expect(panel.getByLabel("TLS Certificate", { exact: true })).toBeVisible();
	await expect(panel.locator("svg.tabler-icon-chevron-down")).toHaveCount(0);
	await expect(panel.locator("svg.tabler-icon-selector").first()).toBeVisible();
});

for (const theme of ["light", "dark"] as const) {
	test(`${theme}: an unticked row box has the same clear edge`, async ({ page, api }) => {
		await deleteAllProxyHosts(api);
		await createProxyHost(api);
		await useTheme(page, theme);
		await page.goto("/nginx/proxy");
		const box = page.getByRole("checkbox").first();
		await expect(box).toHaveAttribute("aria-checked", "false");
		await expect(box).toHaveCSS(
			"box-shadow",
			new RegExp(`${edge[theme].replace(/[()]/g, "\\$&")} 0px 0px 0px 1px`),
		);
	});
}
