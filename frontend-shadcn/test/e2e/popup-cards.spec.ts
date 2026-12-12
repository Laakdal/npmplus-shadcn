import { createProxyHost, deleteAllProxyHosts, expect, test } from "./fixtures";
import { cardHeader, cardHeaders, cardPanel, openAdditionalSettings, openEdit, openNew } from "./proxy-host-dialog";

test.beforeEach(async ({ api }) => deleteAllProxyHosts(api));

const titles = ["Options", "TLS", "Custom Locations", "Advanced"];

test("a new host shows its main fields, then four folded cards that use the defaults", async ({ page }) => {
	const dialog = await openNew(page);
	await expect(dialog.getByRole("tab")).toHaveCount(0);
	for (const label of ["Domain Names", "Scheme", "Forward Hostname / IP / Path", "Forward Port", "Group"])
		await expect(dialog.getByLabel(label, { exact: true })).toBeVisible();
	await expect(cardHeader(dialog, /^Additional settings/)).toHaveAttribute("aria-expanded", "false");
	const headers = cardHeaders(dialog);
	await expect(headers).toHaveCount(4);
	for (const [index, title] of titles.entries()) {
		await expect(headers.nth(index)).toContainText(title);
		await expect(headers.nth(index)).toContainText("Using defaults");
		await expect(headers.nth(index)).toHaveAttribute("aria-expanded", "false");
	}
});

test("a host with changes opens those cards and counts them", async ({ page, api }) => {
	await createProxyHost(api, { npmplus_noindex: true, advanced_config: "client_max_body_size 1g;" });
	await page.goto("/nginx/proxy");
	const dialog = await openEdit(page);
	for (const title of ["Options", "Advanced"]) {
		await expect(cardHeader(dialog, new RegExp(`^${title}`))).toContainText("1 customized");
		await expect(cardHeader(dialog, new RegExp(`^${title}`))).toHaveAttribute("aria-expanded", "true");
	}
	for (const title of ["TLS", "Custom Locations"])
		await expect(cardHeader(dialog, new RegExp(`^${title}`))).toHaveAttribute("aria-expanded", "false");
	await cardPanel(dialog, /^Options/)
		.getByRole("switch", { name: "Disable Response Buffering" })
		.click();
	await expect(cardHeader(dialog, /^Options/)).toContainText("2 customized");
});

test("the popup and its cards are sized like Cloudflare's", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	const dialog = await openNew(page);
	const popup = page.locator("[data-slot=dialog-content]");
	expect((await popup.boundingBox())?.width).toBe(672);
	await expect(popup).toHaveCSS("background-color", "rgb(6, 6, 6)");
	await expect(popup).toHaveCSS("border-radius", "12px");

	await openAdditionalSettings(dialog);
	const group = cardHeader(dialog, /^Options/).locator("xpath=../..");
	await expect(group).toHaveCSS("border-top-color", "rgb(38, 38, 38)");
	await expect(group).toHaveCSS("border-radius", "8px");

	const header = cardHeader(dialog, /^TLS/);
	expect((await header.boundingBox())?.height).toBe(46);
	await expect(header).toHaveCSS("padding-left", "16px");
	await expect(header).toHaveCSS("background-color", "rgb(15, 15, 15)");
	await expect(header.getByText("TLS", { exact: true })).toHaveCSS("font-weight", "500");
	await expect(header.getByText("Certificate, Force HTTPS, HSTS, HTTP/3")).toHaveCSS("color", "rgb(161, 161, 161)");
	await expect(header.getByText("Using defaults").locator("xpath=..")).toHaveCSS(
		"border-top-color",
		"rgb(38, 38, 38)",
	);
	await expect(header.locator("svg")).toHaveCSS("transition-duration", "0.2s");
	await expect(cardPanel(dialog, /^TLS/)).toHaveCSS("transition", /height 0\.3s cubic-bezier\(0, 0, 0\.2, 1\)/);

	// Both in one frame, since the popup may still be sliding in.
	const [cancel, save] = await page.evaluate(() =>
		["Cancel", "Save changes"].map((name) => {
			const button = [...document.querySelectorAll("[role=dialog] button")].find((b) => b.textContent === name);
			const { x, y } = button?.getBoundingClientRect() ?? { x: 0, y: 0 };
			return { x, y };
		}),
	);
	expect(cancel.x).toBeLessThan(save.x);
	expect(cancel.y).toBe(save.y);
});

test("a card opens and folds with its arrow turning", async ({ page }) => {
	const dialog = await openNew(page);
	await openAdditionalSettings(dialog);
	const header = cardHeader(dialog, /^Advanced/);
	const arrow = header.locator("svg");
	await header.click();
	await expect(header).toHaveAttribute("aria-expanded", "true");
	await expect(arrow).toHaveCSS("rotate", "180deg");
	await expect(dialog.getByLabel("Custom Nginx Configuration")).toBeVisible();
	await header.click();
	await expect(header).toHaveAttribute("aria-expanded", "false");
	await expect(arrow).toHaveCSS("rotate", "none");
	await expect(dialog.getByLabel("Custom Nginx Configuration")).toBeHidden();
});
