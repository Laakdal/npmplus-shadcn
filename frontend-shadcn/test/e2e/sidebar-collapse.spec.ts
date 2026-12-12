import type { Page } from "@playwright/test";
import { createUser, deleteUser, expect, test } from "./fixtures";

test.use({ viewport: { width: 1920, height: 983 }, colorScheme: "dark" });

const container = (page: Page) => page.locator('[data-slot="sidebar-container"]');
const sidebarFooter = (page: Page) => page.locator('[data-slot="sidebar-footer"]');
const collapse = (page: Page) => page.getByRole("button", { name: "Collapse sidebar" });
const expand = (page: Page) => page.getByRole("button", { name: "Expand sidebar" });
const nav = (page: Page) => page.getByRole("navigation", { name: "Menu" });
const popup = (page: Page) => page.getByRole("dialog", { name: "Quick search" });

const widthOf = async (page: Page) => (await container(page).boundingBox())?.width;

/** Waits for the 250ms slide, so positions are read where they end up. */
const settled = (page: Page) =>
	page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));

const collapsed = async (page: Page) => {
	await page.goto("/");
	await collapse(page).click();
	await expect(expand(page)).toBeVisible();
	await expect.poll(() => widthOf(page)).toBe(56);
	await settled(page);
};

test("the button collapses the sidebar to a 56px rail of 34px items and expands it again", async ({ page }) => {
	await page.goto("/");
	await expect.poll(() => widthOf(page)).toBe(260);
	const before = await page.getByRole("main").boundingBox();

	await collapse(page).click();
	await expect(expand(page)).toBeVisible();
	await expect.poll(() => widthOf(page)).toBe(56);
	await expect.poll(async () => (await page.getByRole("main").boundingBox())?.x).toBeLessThan(before?.x ?? 0);
	await settled(page);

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
	await page.mouse.move(900, 500);
	await page.reload();
	await expect(expand(page)).toBeVisible();
	await expect.poll(() => widthOf(page)).toBe(56);

	await expand(page).click();
	await expect.poll(() => widthOf(page)).toBe(260);
	await page.reload();
	await expect(collapse(page)).toBeVisible();
	await expect.poll(() => widthOf(page)).toBe(260);
});

test("hovering the folded rail widens it over the page with labels, and leaving folds it back", async ({ page }) => {
	await collapsed(page);
	await page.mouse.move(900, 500);
	await page.mouse.move(28, 400);
	await expect.poll(() => widthOf(page)).toBe(260);
	await expect(nav(page).getByRole("link", { name: "Certificates" })).toContainText("Certificates");
	await expect(gap(page)).toHaveJSProperty("offsetWidth", 56);
	await expect(page.getByRole("main")).toHaveJSProperty("offsetLeft", 56);
	await expect(container(page)).toHaveCSS("box-shadow", "none");
	await expect(expand(page)).toBeVisible();

	await page.mouse.move(900, 500);
	await expect.poll(() => widthOf(page)).toBe(56);
	await expect(gap(page)).toHaveJSProperty("offsetWidth", 56);
});

test("in the widened rail Hosts shows its pages, a click navigates, and moving away folds it again", async ({
	page,
}) => {
	await collapsed(page);
	await page.mouse.move(900, 500);
	await page.mouse.move(28, 400);
	await expect.poll(() => widthOf(page)).toBe(260);
	await nav(page).getByRole("link", { name: "Proxy Hosts" }).click();
	await expect(page).toHaveURL(/\/nginx\/proxy$/);
	await page.mouse.move(900, 500);
	await expect.poll(() => widthOf(page)).toBe(56);
	await expect(nav(page).getByRole("button", { name: "Hosts" })).toBeVisible();
});

test("the widened rail leaves out Hosts pages the user cannot see", async ({ api, signInAs }) => {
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
		await limited.mouse.move(900, 500);
		await limited.mouse.move(28, 400);
		await expect(nav(limited).getByRole("link", { name: "Redirection Hosts" })).toBeVisible();
		await expect(nav(limited).getByRole("link", { name: "404 Hosts" })).toBeVisible();
		await expect(nav(limited).getByRole("link", { name: "Proxy Hosts" })).toHaveCount(0);
		await expect(nav(limited).getByRole("link", { name: "Streams" })).toHaveCount(0);
	} finally {
		await deleteUser(api, user.id);
	}
});

test("keyboard focus in the folded rail widens it, and focus leaving folds it", async ({ page }) => {
	await collapsed(page);
	await page.mouse.move(900, 500);
	await page.getByRole("banner").getByRole("button").first().focus();
	await page.keyboard.press("Shift+Tab");
	await expect(expand(page)).toBeFocused();
	await expect.poll(() => widthOf(page)).toBe(260);
	await page.keyboard.press("Shift+Tab");
	await expect(nav(page).getByRole("link", { name: "Settings" })).toBeFocused();
	expect(await widthOf(page)).toBe(260);
	await page.getByRole("button", { name: "Theme" }).focus();
	await expect.poll(() => widthOf(page)).toBe(56);
});

test("the button pins the widened rail open, and the page slides over", async ({ page }) => {
	await collapsed(page);
	await page.mouse.move(900, 500);
	await page.mouse.move(28, 400);
	await expect.poll(() => widthOf(page)).toBe(260);
	await expand(page).click();
	await expect(collapse(page)).toBeVisible();
	await expect(gap(page)).toHaveJSProperty("offsetWidth", 260);
	await page.mouse.move(900, 500);
	await expect(page.getByRole("main")).toHaveJSProperty("offsetLeft", 260);
	expect(await widthOf(page)).toBe(260);
	expect(await page.evaluate(() => localStorage.getItem("npmplus-sidebar"))).toBe("open");
});

test("the search icon button opens quick search, and Ctrl+K still does", async ({ page }) => {
	await collapsed(page);
	const button = page.getByRole("button", { name: "Quick search" });
	expect(await button.boundingBox()).toMatchObject({ x: 11, width: 34, height: 34 });
	await expect(button.locator("kbd")).toBeHidden();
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
	await settled(page);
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

const gap = (page: Page) => page.locator('[data-slot="sidebar-gap"]');
const searchButton = (page: Page) => page.getByRole("button", { name: "Quick search" });
const slide = "cubic-bezier(0.77, 0, 0.175, 1)";
const ease = "cubic-bezier(0.4, 0, 0.2, 1)";

/** Pauses the transitions the click started and reads widths at each moment, as Cloudflare's were measured. */
async function widthsDuringToggle(page: Page, button: ReturnType<typeof collapse>) {
	await button.click();
	return page.evaluate(() => {
		const read = (slot: string) =>
			document.querySelector(`[data-slot="${slot}"]`)?.getBoundingClientRect().width ?? 0;
		const animations = document.getAnimations();
		for (const animation of animations) animation.pause();
		const at = (time: number) => {
			for (const animation of animations) animation.currentTime = time;
			return { time, sidebar: read("sidebar-container"), gap: read("sidebar-gap") };
		};
		const frames = [0, 50, 125, 200, 250].map(at);
		for (const animation of animations) animation.finish();
		return frames;
	});
}

test("like Cloudflare, the sidebar changes width at once and the page beside it slides over 250ms", async ({
	page,
}) => {
	await page.goto("/");
	await expect.poll(() => widthOf(page)).toBe(260);
	await expect(gap(page)).toHaveCSS("transition-property", "width");
	await expect(gap(page)).toHaveCSS("transition-duration", "0.25s");
	await expect(gap(page)).toHaveCSS("transition-timing-function", slide);
	expect(await container(page).evaluate((element) => getComputedStyle(element).transitionProperty)).not.toMatch(
		/width|all/,
	);

	const closing = await widthsDuringToggle(page, collapse(page));
	expect(closing.map((frame) => frame.sidebar)).toEqual([56, 56, 56, 56, 56]);
	expect(closing[0].gap).toBe(260);
	expect(closing[1].gap).toBeGreaterThan(245);
	expect(closing[2].gap).toBeGreaterThan(120);
	expect(closing[2].gap).toBeLessThan(190);
	expect(closing[3].gap).toBeLessThan(70);
	expect(closing[4].gap).toBe(56);
	await expect(page.getByRole("main")).toHaveJSProperty("offsetLeft", 56);

	const opening = await widthsDuringToggle(page, expand(page));
	expect(opening.map((frame) => frame.sidebar)).toEqual([260, 260, 260, 260, 260]);
	expect(opening[0].gap).toBe(56);
	expect(opening[1].gap).toBeLessThan(70);
	expect(opening[4].gap).toBe(260);
	await expect(nav(page).getByRole("link", { name: "Dashboard" })).toContainText("Dashboard");
});

test("the sidebar sits above the page while the page slides out from under it", async ({ page }) => {
	await page.goto("/");
	const sidebarLayer = Number(await container(page).evaluate((element) => getComputedStyle(element).zIndex));
	const headerLayer = Number(await page.getByRole("banner").evaluate((element) => getComputedStyle(element).zIndex));
	expect(sidebarLayer).toBeGreaterThan(headerLayer);
});

test("inside the sidebar, spacing and the search box ease over 250ms as the icons move into the rail", async ({
	page,
}) => {
	await page.goto("/");
	const header = container(page).locator('[data-slot="sidebar-header"]');
	const searchRow = searchButton(page).locator("xpath=..");
	const row = nav(page).getByRole("link", { name: "Dashboard" });
	for (const [name, element] of Object.entries({ header, searchRow, nav: nav(page), row })) {
		const style = await element.evaluate((node) => getComputedStyle(node));
		expect(style.transitionProperty, name).toMatch(/padding/);
		expect(style.transitionDuration, name).toMatch(/^0\.25s/);
		expect(style.transitionTimingFunction, name).toMatch(new RegExp(`^${ease.replace(/[().]/g, "\\$&")}`));
	}
	await expect(searchButton(page)).toHaveCSS("transition-duration", /^0\.25s/);
	await expect(searchButton(page)).toHaveCSS("transition-property", /background-color/);

	await collapse(page).click();
	await expect.poll(() => widthOf(page)).toBe(56);
	await expect(searchButton(page)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
	await expect(searchButton(page)).toHaveCSS("box-shadow", /^(none|(rgba\(0, 0, 0, 0\)[^,]*(, )?)+)$/);
});

test("with reduced motion the sidebar and the page change at once", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/");
	await expect.poll(() => widthOf(page)).toBe(260);
	await collapse(page).click();
	const moving = await page.evaluate(() =>
		document
			.getAnimations()
			.filter((animation) => (animation.effect as KeyframeEffect | null)?.target?.closest("[data-slot=sidebar]"))
			.map((animation) => (animation as CSSTransition).transitionProperty)
			.filter((property) => /width|padding|margin|left|right|translate|transform|scale/.test(property)),
	);
	expect(moving).toEqual([]);
	expect((await gap(page).boundingBox())?.width).toBe(56);
});

/** Pauses the transitions a click started inside `scope` and reads `read` at each moment. */
async function sampleTransitions(page: Page, times: number[], scope: string, read: string) {
	return page.evaluate(
		async ([times, scope, read]) => {
			const root = document.querySelector(scope as string);
			const target = document.querySelector(read as string);
			const started = () =>
				document
					.getAnimations()
					.filter((animation) => root?.contains((animation.effect as KeyframeEffect).target));
			for (let frame = 0; frame < 30 && started().length === 0; frame++) {
				await new Promise(requestAnimationFrame);
			}
			const animations = started();
			for (const animation of animations) animation.pause();
			const heights = (times as number[]).map((time) => {
				for (const animation of animations) animation.currentTime = time;
				return Math.round(target?.getBoundingClientRect().height ?? -1);
			});
			for (const animation of animations) animation.finish();
			return heights;
		},
		[times, scope, read] as const,
	);
}

test("like Cloudflare, the Hosts group opens and closes smoothly over 250ms and its arrow turns in 200ms", async ({
	page,
}) => {
	await page.goto("/");
	const hosts = nav(page).getByRole("button", { name: "Hosts" });
	const panel = nav(page).locator('[data-slot="collapsible-content"]');
	await expect.poll(async () => (await panel.boundingBox())?.height ?? 0).toBeGreaterThan(100);
	const full = Math.round((await panel.boundingBox())?.height ?? 0);
	await expect(panel).toHaveCSS("transition-property", "height");
	await expect(panel).toHaveCSS("transition-duration", "0.25s");
	await expect(panel).toHaveCSS("transition-timing-function", slide);
	await expect(hosts.locator("svg").last()).toHaveCSS("transition-duration", /^0\.2s/);

	await hosts.click();
	const closing = await sampleTransitions(page, [0, 50, 125, 250], "nav", '[data-slot="collapsible-content"]');
	expect(closing[0]).toBe(full);
	expect(closing[1]).toBeGreaterThan(full * 0.9);
	expect(closing[2]).toBeLessThan(full * 0.8);
	expect(closing[2]).toBeGreaterThan(full * 0.2);
	await expect(panel).toBeHidden();

	await hosts.click();
	const opening = await sampleTransitions(page, [0, 50, 125, 250], "nav", '[data-slot="collapsible-content"]');
	expect(opening[0]).toBe(0);
	expect(opening[1]).toBeLessThan(full * 0.1);
	expect(opening[3]).toBe(full);
	await expect(nav(page).getByRole("link", { name: "Proxy Hosts" })).toBeVisible();
});

test("with reduced motion the Hosts group opens at once", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/");
	await expect(nav(page).locator('[data-slot="collapsible-content"]')).toHaveCSS("transition-property", "none");
});

/** Starts sampling when the rail's peek state changes, then moves the pointer to cause it. */
async function widthsDuringPeek(page: Page, to: "open" | "shut", x: number, y: number) {
	const sampling = page.evaluate(
		(to) =>
			new Promise<number[]>((resolve) => {
				const panel = document.querySelector('[data-slot="sidebar-container"]') as HTMLElement;
				const gapElement = document.querySelector('[data-slot="sidebar-gap"]') as HTMLElement;
				new MutationObserver((_, observer) => {
					if (panel.dataset.peek !== to) return;
					observer.disconnect();
					const animations = document
						.getAnimations()
						.filter((a) => (a.effect as KeyframeEffect).target === panel);
					for (const animation of animations) animation.pause();
					const widths = [0, 50, 125, 250].map((time) => {
						for (const animation of animations) animation.currentTime = time;
						return Math.round(panel.getBoundingClientRect().width);
					});
					for (const animation of animations) animation.finish();
					resolve([...widths, gapElement.offsetWidth]);
				}).observe(panel, { attributes: true, attributeFilter: ["data-peek"] });
			}),
		to,
	);
	await page.mouse.move(x, y);
	return sampling;
}

test("like Cloudflare, the rail widens and folds over 250ms with the page staying put", async ({ page }) => {
	await collapsed(page);
	await page.mouse.move(900, 500);
	const opening = await widthsDuringPeek(page, "open", 28, 400);
	expect(opening[0]).toBe(56);
	expect(opening[1]).toBeLessThan(75);
	expect(opening[2]).toBeGreaterThan(100);
	expect(opening[2]).toBeLessThan(220);
	expect(opening[3]).toBe(260);
	expect(opening[4]).toBe(56);
	await expect(container(page)).toHaveCSS("transition-property", "width");
	await expect(container(page)).toHaveCSS("transition-duration", "0.25s");
	await expect(container(page)).toHaveCSS("transition-timing-function", slide);

	const closing = await widthsDuringPeek(page, "shut", 900, 500);
	expect(closing[0]).toBe(260);
	expect(closing[1]).toBeGreaterThan(240);
	expect(closing[3]).toBe(56);
	expect(closing[4]).toBe(56);
});

test("with reduced motion the rail widens at once", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await collapsed(page);
	await page.mouse.move(900, 500);
	await page.mouse.move(28, 400);
	await expect.poll(() => widthOf(page)).toBe(260);
	await expect(container(page)).toHaveCSS("transition-property", "none");
});

test("while the rail widens its labels stay on one line and are clipped, not wrapped", async ({ page }) => {
	await collapsed(page);
	await page.mouse.move(900, 500);
	const heights = page.evaluate(
		() =>
			new Promise<number[]>((resolve) => {
				const panel = document.querySelector('[data-slot="sidebar-container"]') as HTMLElement;
				new MutationObserver((_, observer) => {
					if (panel.dataset.peek !== "open") return;
					observer.disconnect();
					for (const animation of document.getAnimations()) {
						animation.pause();
						animation.currentTime = 110;
					}
					const rows = [...panel.querySelectorAll("nav a, nav button")].map((row) =>
						Math.round(row.getBoundingClientRect().height),
					);
					for (const animation of document.getAnimations()) animation.finish();
					resolve(rows);
				}).observe(panel, { attributes: true, attributeFilter: ["data-peek"] });
			}),
	);
	await page.mouse.move(28, 400);
	expect(new Set(await heights)).toEqual(new Set([34]));
});
