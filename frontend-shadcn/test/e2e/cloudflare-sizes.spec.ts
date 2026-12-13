import type { Locator } from "@playwright/test";
import { createProxyHost, deleteAllProxyHosts, expect, test } from "./fixtures";
import { cardPanel, openCard, openNew } from "./proxy-host-dialog";

test.use({ viewport: { width: 1920, height: 983 }, colorScheme: "dark" });

const cf = {
	page: "rgb(3, 3, 3)",
	card: "rgb(15, 15, 15)",
	fill: "rgb(23, 23, 23)",
	line: "rgb(38, 38, 38)",
	edge: "rgb(51, 51, 51)",
	text: "rgb(245, 245, 245)",
	blue: "rgb(84, 145, 246)",
};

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
	await expect(page.locator("body")).toHaveCSS("background-color", cf.page);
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
	await expect(add).toHaveCSS("background-color", cf.blue);
	const help = page.getByRole("button", { name: "Help" });
	expect((await box(help))?.height).toBe(36);
	await expect(help).toHaveCSS("background-color", cf.card);
	await expect(help).toHaveCSS("border-top-color", cf.edge);
});

test("search box: filled, with Cloudflare's faint #333 edge", async ({ page }) => {
	const search = page.locator("[data-slot=input-group]").first();
	await expect(search).toHaveCSS("background-color", cf.fill);
	await expect(search).toHaveCSS("border-top-color", cf.edge);
});

test("text boxes: focus shows Cloudflare's 1.5px light grey edge instead of a blue glow", async ({ page }) => {
	const dialog = await openNew(page);
	const port = dialog.getByLabel("Forward Port");
	await port.focus();
	await expect(port).toHaveCSS("border-top-color", "oklch(0.935 0 0 / 0.5)");
	await expect(port).toHaveCSS("box-shadow", /oklch\(0\.935 0 0 \/ 0\.5\) 0px 0px 0px 0\.5px/);
});

test("dropdown menus: 6px padding, 33px rows, #171717 fill with a #333 edge, 8px below the button", async ({
	page,
}) => {
	const account = page.getByRole("button", { name: "Account" });
	await account.click();
	const menu = page.getByRole("menu");
	await expect(menu).toHaveCSS("background-color", cf.fill);
	await expect(menu).toHaveCSS("padding-top", "6px");
	await expect(menu).toHaveCSS("box-shadow", new RegExp(`${cf.edge.replace(/[()]/g, "\\$&")} 0px 0px 0px 1px`));
	const buttonBottom = await account.evaluate((e) => Math.round(e.getBoundingClientRect().bottom));
	await expect.poll(async () => (await box(menu))?.y).toBe(buttonBottom + 8);
	const item = menu.getByRole("menuitem").first();
	await item.hover();
	expect((await box(item))?.height).toBe(33);
	await expect(item).toHaveCSS("padding-left", "8px");
	await expect(item).toHaveCSS("column-gap", "8px");
	await expect(item).toHaveCSS("background-color", cf.line);
	const line = menu.getByRole("separator").first();
	await expect(line).toHaveCSS("background-color", cf.line);
	await expect(line).toHaveCSS("margin-left", "-6px");
});

test("table: 12px cell sides, bold white headings, #262626 row lines, #333 frame", async ({ page }) => {
	const table = page.getByRole("table");
	const frame = page.locator("[data-slot=data-list]");
	await expect(frame).toHaveCSS("border-top-color", cf.edge);
	await expect(frame).toHaveCSS("border-radius", "8px");
	await expect(frame).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
	await expect(page.locator("[data-slot=data-list-table]")).toHaveCSS("background-color", cf.card);
	const heading = table.getByRole("columnheader", { name: "Source" });
	expect((await box(heading))?.height).toBe(40);
	await expect(heading).toHaveCSS("padding-left", "12px");
	const sort = heading.getByRole("button");
	await expect(sort).toHaveCSS("font-weight", "600");
	await expect(sort).toHaveCSS("color", cf.text);
	const row = table.getByRole("row").nth(1);
	await expect(row.getByRole("cell").filter({ hasText: "app.example.com" })).toHaveCSS("padding-left", "12px");
	await expect(table.getByRole("row").first()).toHaveCSS("border-bottom-color", cf.line);
});

test("form fields: domain list, searchable select and code box share the text boxes' #171717 fill", async ({
	page,
}) => {
	const dialog = await openNew(page);
	await expect(dialog.getByLabel("Forward Hostname / IP / Path")).toHaveCSS("background-color", cf.fill);
	await expect(dialog.locator("[data-slot=domain-names]")).toHaveCSS("background-color", cf.fill);
	await openCard(dialog, "TLS");
	await expect(dialog.getByLabel("TLS Certificate", { exact: true })).toHaveCSS("background-color", cf.fill);
	await openCard(dialog, "Advanced");
	await expect(dialog.locator("[data-color-mode]")).toHaveCSS("background-color", cf.fill);
});

test("table headings: grey up-down chevrons, a white chevron once sorted, thin lines between columns", async ({
	page,
}) => {
	const heading = page.getByRole("columnheader", { name: "Source" });
	const icon = heading.locator("svg");
	await expect(icon).toHaveCSS("color", "rgb(161, 161, 161)");
	expect(await icon.boundingBox()).toMatchObject({ width: 16, height: 16 });
	await heading.getByRole("button").click();
	await expect(heading.locator("svg")).toHaveCSS("color", cf.text);
	const line = await heading.evaluate((element) => {
		const after = getComputedStyle(element, "::after");
		return [after.backgroundColor, after.width, after.height];
	});
	expect(line).toEqual([cf.line, "2px", "20px"]);
	const last = page.getByRole("columnheader").last();
	expect(await last.evaluate((element) => getComputedStyle(element, "::after").display)).toBe("none");
});

test("table rows: names in normal weight, Edit as a borderless 36px text button", async ({ page }) => {
	const row = page.getByRole("table").getByRole("row").nth(1);
	await expect(row.getByRole("link", { name: "app.example.com" })).toHaveCSS("font-weight", "400");
	const edit = row.getByRole("button", { name: "Edit" });
	expect((await box(edit))?.height).toBe(36);
	await expect(edit).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
	await expect(edit).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
	await expect(edit).toHaveCSS("padding-left", "12px");
});

test("toolbar: a 500px search box, then Display options and Add, 8px apart, 24px above the table", async ({ page }) => {
	const search = await page.locator("[data-slot=input-group]").first().boundingBox();
	const options = await page.getByRole("button", { name: /^Display options/ }).boundingBox();
	const add = await page.getByRole("button", { name: "Add Proxy Host" }).boundingBox();
	const frame = await page.locator("[data-slot=data-list]").boundingBox();
	expect(Math.round(search?.width ?? 0)).toBe(500);
	expect(Math.round((options?.x ?? 0) - ((search?.x ?? 0) + (search?.width ?? 0)))).toBe(8);
	expect(Math.round((add?.x ?? 0) - ((options?.x ?? 0) + (options?.width ?? 0)))).toBe(8);
	expect(Math.round((frame?.y ?? 0) - ((search?.y ?? 0) + (search?.height ?? 0)))).toBe(24);
});

test("names: the subdomain in white, the main domain in grey", async ({ page }) => {
	const link = page.getByRole("link", { name: "app.example.com" });
	await expect(link.getByText("app", { exact: true })).toHaveCSS("color", cf.text);
	await expect(link.getByText(".example.com", { exact: true })).toHaveCSS("color", "rgb(161, 161, 161)");
});

test("primary button: Cloudflare's deeper blue gradient, a light top line and a dark blue edge", async ({ page }) => {
	const add = page.getByRole("button", { name: "Add Proxy Host" });
	await expect(add).toHaveCSS(
		"background-image",
		/linear-gradient\(.*rgb\(42, 118, 240\) 0%, rgb\(0, 90, 235\) 100%\)/,
	);
	const shadow = await add.evaluate((element) => getComputedStyle(element).boxShadow);
	expect(shadow).toContain("rgb(84, 145, 246) 0px 1px 0px 0px inset");
	expect(shadow).toContain("rgb(0, 77, 204) 0px 0px 0px 1px");
});

test("group rows: no band of their own, only the small grey label", async ({ page, api }) => {
	await createProxyHost(api, { domain_names: ["b.example.com"], meta: { directory: "Media" } });
	await page.reload();
	const label = page.getByRole("rowheader", { name: "Media" });
	await expect(label).toHaveCSS("color", "rgb(161, 161, 161)");
	await expect(page.getByRole("row").filter({ has: label })).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

test("page description: a 14px grey line 8px under the title", async ({ page }) => {
	const description = page.getByRole("paragraph").filter({ hasText: "Send traffic for your domains to the apps" });
	expect(await box(description)).toMatchObject({ x: 292, y: 134, height: 21 });
	await expect(description).toHaveCSS("font-size", "14px");
	await expect(description).toHaveCSS("color", "rgb(161, 161, 161)");
});

test("table card: the count in a page-coloured band on top, the table in #0f0f0f, a page-coloured footer", async ({
	page,
}) => {
	const count = page.getByRole("paragraph").filter({ hasText: "You have 1 Proxy Host" });
	await expect(count).toHaveCSS("font-size", "14px");
	await expect(count).toHaveCSS("color", "rgb(161, 161, 161)");
	await expect(count.locator("strong")).toHaveCSS("color", cf.text);
	await expect(count.locator("strong")).toHaveCSS("font-weight", "600");
	const frame = await box(page.locator("[data-slot=data-list]"));
	const table = await box(page.locator("[data-slot=data-list-table]"));
	expect((table?.y ?? 0) - (frame?.y ?? 0)).toBe(38);
	const footer = page.locator("[data-slot=data-list-footer]");
	expect((await box(footer))?.height).toBe(32);
	await expect(footer).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
	await expect(footer).toHaveCSS("border-top-color", cf.edge);
	await expect(footer.getByText("Showing 1-1 of 1")).toHaveCSS("font-size", "13px");
});

test("tick boxes: 16px, #0f0f0f with a clear #6b6b6b ring; ticked: light fill, 12px dark tick, #262626 row", async ({
	page,
}) => {
	const tick = page.getByRole("checkbox", { name: "Select app.example.com" });
	const table = await box(page.locator("[data-slot=data-list-table]"));
	const off = await box(tick);
	expect(off?.height).toBe(16);
	expect((off?.x ?? 0) - (table?.x ?? 0)).toBe(14);
	await expect(tick).toHaveCSS("border-radius", "4px");
	await expect(tick).toHaveCSS("background-color", cf.card);
	await expect(tick).toHaveCSS("box-shadow", /rgb\(107, 107, 107\) 0px 0px 0px 1px/);
	await tick.click();
	await expect(tick).toHaveCSS("background-color", cf.text);
	await expect(tick).toHaveCSS("box-shadow", /rgb\(245, 245, 245\) 0px 0px 0px 1px/);
	const icon = tick.locator("svg:visible");
	expect(await icon.boundingBox()).toMatchObject({ width: 12, height: 12 });
	await expect(icon).toHaveCSS("color", cf.page);
	await expect(page.getByRole("row", { name: /app\.example\.com/ })).toHaveCSS("background-color", cf.line);
});

test("tick boxes: the select-all box shows a dash while only some rows are ticked", async ({ page, api }) => {
	await createProxyHost(api, { domain_names: ["b.example.com"] });
	await page.reload();
	await page.getByRole("checkbox", { name: "Select app.example.com" }).click();
	const all = page.getByRole("checkbox", { name: "Select all 2 Proxy Hosts" });
	await expect(all).toHaveCSS("background-color", cf.text);
	await expect(all.locator("svg:visible")).toHaveAttribute("class", /tabler-icon-minus/);
	await all.click();
	await expect(all.locator("svg:visible")).toHaveAttribute("class", /tabler-icon-check/);
});

test("red buttons: solid red with white text and a dark red edge, as Cloudflare's Delete", async ({ page }) => {
	await page.getByRole("checkbox", { name: "Select app.example.com" }).click();
	const remove = page.getByRole("button", { name: "Delete 1" });
	expect((await box(remove))?.height).toBe(36);
	await expect(remove).toHaveCSS("background-color", "rgb(248, 113, 113)");
	await expect(remove).toHaveCSS("color", "rgb(255, 255, 255)");
	await expect(remove).toHaveCSS("box-shadow", /0px 0px 0px 1px/);
});

test("display options: outline button, menu centred under it, bold label, tick on the left of 33px rows", async ({
	page,
}) => {
	const button = page.getByRole("button", { name: /^Display options/ });
	await expect(button).toHaveCSS("background-color", cf.card);
	await expect(button).toHaveCSS("padding-left", "10px");
	await button.click();
	const menu = page.getByRole("menu");
	const b = await button.boundingBox();
	const m = await menu.boundingBox();
	const offCentre = (m?.x ?? 0) + (m?.width ?? 0) / 2 - ((b?.x ?? 0) + (b?.width ?? 0) / 2);
	expect(Math.abs(offCentre)).toBeLessThanOrEqual(1);
	const label = menu.getByText("Edit columns");
	await expect(label).toHaveCSS("font-size", "14px");
	await expect(label).toHaveCSS("font-weight", "600");
	await expect(label).toHaveCSS("color", cf.text);
	const item = menu.getByRole("menuitemcheckbox", { name: "TLS" });
	expect((await box(item))?.height).toBe(33);
	await expect(item).toHaveCSS("padding-left", "32px");
	const tick = item.locator("svg");
	const tickBox = await box(tick);
	expect((tickBox?.x ?? 0) - ((await box(item))?.x ?? 0)).toBe(9);
	expect(Math.round((await tick.boundingBox())?.width ?? 0)).toBe(12);
});

test("popup frame: a #060606 outer frame with 6px padding holds a #0f0f0f inner box with a #262626 ring, and the buttons sit below that box", async ({
	page,
}) => {
	const dialog = await openNew(page);
	await expect(dialog).toHaveCSS("background-color", "rgb(6, 6, 6)");
	await expect(dialog).toHaveCSS("padding", "6px");
	const frame = dialog.locator("[data-slot=form-frame]");
	await expect(frame).toHaveCSS("background-color", cf.card);
	await expect(frame).toHaveCSS("border-radius", "8px");
	await expect(frame).toHaveCSS("box-shadow", new RegExp(`${cf.line.replace(/[()]/g, "\\$&")} 0px 0px 0px 1px`));
	const outer = await box(dialog);
	const inner = await box(frame);
	expect(inner?.x).toBe((outer?.x ?? 0) + 6);
	expect(inner?.y).toBe((outer?.y ?? 0) + 6);
	const save = dialog.getByRole("button", { name: "Save changes" });
	const cancel = dialog.getByRole("button", { name: "Cancel" });
	expect((await box(cancel))?.x).toBe(inner?.x);
	expect((await box(save))?.y).toBe((inner?.y ?? 0) + (inner?.height ?? 0) + 7);
	expect((await box(save))?.y).toBe((outer?.y ?? 0) + (outer?.height ?? 0) - 6 - 36);
});

test("switches: on is Cloudflare's #155dfc with a #2b7fff edge and a light blue knob", async ({ page }) => {
	const dialog = await openNew(page);
	await openCard(dialog, "Options");
	const on = dialog.getByRole("switch").first();
	await on.click();
	await expect(on).toHaveAttribute("aria-checked", "true");
	await expect(on).toHaveCSS("background-color", "rgb(21, 93, 252)");
	await expect(on).toHaveCSS("box-shadow", /rgb\(43, 127, 255\) 0px 0px 0px 1px/);
	await expect(on.locator("[data-slot=switch-thumb]")).toHaveCSS("background-color", "rgb(142, 197, 255)");
});

test("switch rows: 54px apart", async ({ page }) => {
	const dialog = await openNew(page);
	await openCard(dialog, "Options");
	const switches = cardPanel(dialog, /^Options/).getByRole("switch");
	await expect
		.poll(() =>
			switches.evaluateAll(([first, second]) =>
				Math.round(second.getBoundingClientRect().y - first.getBoundingClientRect().y),
			),
		)
		.toBe(54);
});

test("popup backdrop: #f3f3f3 in light and #0b0b0b in dark, at 80%, without blur", async ({ page }) => {
	const overlay = page.locator("[data-slot=dialog-overlay]");
	const expectBackdrop = async (color: string) => {
		await page.getByRole("button", { name: "Add Proxy Host" }).click();
		await expect(page.getByRole("dialog")).toBeVisible();
		await expect(overlay).toHaveCSS("background-color", color);
		await expect(overlay).toHaveCSS("opacity", "0.8");
		await expect(overlay).toHaveCSS("backdrop-filter", "none");
	};
	await expectBackdrop("rgb(11, 11, 11)");
	await page.addInitScript(() => localStorage.setItem("npmplus-theme", "light"));
	await page.reload();
	await expect(page.getByRole("table")).toBeVisible();
	await expectBackdrop("rgb(243, 243, 243)");
});

test("focus ring: Cloudflare's solid 2px blue, with a 2px gap around primary buttons", async ({ page }) => {
	const help = page.getByRole("button", { name: "Help" });
	const add = page.getByRole("button", { name: "Add Proxy Host" });
	const sort = page.getByRole("button", { name: "Source" });
	const link = page.getByRole("contentinfo").getByRole("link").first();
	const expectRing = async (blue: string) => {
		const ring = new RegExp(`${blue.replace(/[().]/g, "\\$&")} 0px 0px 0px 2px`);
		for (const control of [help, sort, link]) {
			await control.focus();
			await expect(control).toHaveCSS("box-shadow", ring);
		}
		await add.focus();
		await expect(add).toHaveCSS("box-shadow", new RegExp(`${blue.replace(/[().]/g, "\\$&")} 0px 0px 0px 4px`));
		const domain = page.getByRole("link", { name: "app.example.com" });
		await domain.focus();
		await expect(domain).toHaveCSS("outline-color", blue);
	};
	await expectRing("oklch(0.51948 0.2324 260)");
	await page.addInitScript(() => localStorage.setItem("npmplus-theme", "light"));
	await page.reload();
	await expect(page.getByRole("table")).toBeVisible();
	await expectRing("oklch(0.5772 0.2324 260)");
});
