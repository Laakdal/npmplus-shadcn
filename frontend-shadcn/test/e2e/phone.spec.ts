import type { Locator, Page } from "@playwright/test";
import {
	createAccessList,
	createDeadHost,
	createProxyHost,
	createRedirectionHost,
	createStream,
	deleteAllAccessLists,
	deleteAllDeadHosts,
	deleteAllProxyHosts,
	deleteAllRedirectionHosts,
	deleteAllStreams,
	expect,
	test,
} from "./fixtures";

const pages = [
	"/",
	"/nginx/proxy",
	"/nginx/redirection",
	"/nginx/stream",
	"/nginx/404",
	"/access",
	"/certificates",
	"/users",
	"/audit-log",
	"/settings",
	"/no-such-page",
];

const popups: [path: string, open: (page: Page) => Promise<void>, buttons: [string, RegExp]][] = [];
const formButtons: [string, RegExp] = ["Cancel", /^Save/];
for (const [path, add] of [
	["/nginx/proxy", "Add Proxy Host"],
	["/nginx/redirection", "Add Redirection Host"],
	["/nginx/stream", "Add Stream"],
	["/nginx/404", "Add 404 Host"],
	["/access", "Add Access List"],
	["/users", "Add User"],
] as const) {
	popups.push([path, (page) => page.getByRole("button", { name: add }).first().click(), formButtons]);
	popups.push([path, (page) => page.getByRole("button", { name: "Edit" }).first().click(), formButtons]);
}
for (const [item, buttons] of [
	["Change Password", formButtons],
	["Two-Factor Auth", ["Close", /^Enable Two-Factor/]],
] as const) {
	popups.push([
		"/",
		async (page) => {
			await page.getByRole("button", { name: "Account" }).click();
			await page.getByRole("menuitem", { name: item }).click();
		},
		[...buttons],
	]);
}

test.beforeAll(async ({ api }) => {
	for (const clear of [
		deleteAllProxyHosts,
		deleteAllRedirectionHosts,
		deleteAllDeadHosts,
		deleteAllStreams,
		deleteAllAccessLists,
	])
		await clear(api);
	await createProxyHost(api, { domain_names: ["a-rather-long-subdomain-name.media.example.com"] });
	await createRedirectionHost(api);
	await createDeadHost(api);
	await createStream(api);
	await createAccessList(api, "Phone");
});

const sideways = (page: Page) =>
	page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function expectOnScreen(page: Page, target: Locator) {
	const viewport = page.viewportSize();
	const box = await target.boundingBox();
	expect(box).not.toBeNull();
	if (!box || !viewport) return;
	expect(box.x).toBeGreaterThanOrEqual(0);
	expect(box.y).toBeGreaterThanOrEqual(0);
	expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
	expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
}

for (const viewport of [
	{ width: 390, height: 844 },
	{ width: 360, height: 740 },
]) {
	test.describe(`on a ${viewport.width}px touch phone`, () => {
		test.use({ viewport, hasTouch: true });

		test("no page scrolls sideways, signed in or out", async ({ page, browser }) => {
			for (const path of pages) {
				await page.goto(path);
				await expect(page.getByRole("main")).toBeVisible();
				await expect.poll(() => sideways(page), path).toBe(0);
			}
			const signedOut = await browser.newContext({
				viewport,
				hasTouch: true,
				storageState: { cookies: [], origins: [] },
			});
			const login = await signedOut.newPage();
			await login.goto("/");
			await expect(login.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
			expect(await sideways(login)).toBe(0);
			await signedOut.close();
		});

		test("the menu opens with a tap, goes to a page and closes", async ({ page }) => {
			await page.goto("/");
			await page.getByRole("button", { name: "Menu" }).tap();
			await page.getByRole("link", { name: "Audit Logs" }).tap();
			await expect(page).toHaveURL(/\/audit-log$/);
			await expect(page.getByRole("link", { name: "Audit Logs" })).toBeHidden();
			expect(await sideways(page)).toBe(0);
		});

		test("every popup fills the screen with its buttons in reach and nothing sticking out", async ({ page }) => {
			test.setTimeout(120_000);
			for (const [path, open, [cancel, confirm]] of popups) {
				await page.goto(path);
				await expect(page.getByRole("main")).toBeVisible();
				await open(page);
				const dialog = page.getByRole("dialog");
				await expect(dialog).toBeVisible();
				await expect
					.poll(async () => {
						const box = await dialog.boundingBox();
						return box && [box.x, box.y, Math.round(box.width), Math.round(box.height)];
					})
					.toEqual([0, 0, viewport.width, viewport.height]);
				await expectOnScreen(page, dialog.getByRole("button", { name: cancel, exact: true }).last());
				await expectOnScreen(page, dialog.getByRole("button", { name: confirm }));
				expect(
					await dialog.evaluate((element) => element.scrollWidth - element.clientWidth),
					`${path} popup`,
				).toBeLessThanOrEqual(0);
				await page.keyboard.press("Escape");
				await expect(dialog).toBeHidden();
			}
		});

		test("a switch also flips when its name is tapped, so the target is the whole line", async ({ page }) => {
			await page.goto("/nginx/redirection");
			await page.getByRole("button", { name: "Add Redirection Host" }).first().click();
			const dialog = page.getByRole("dialog");
			const toggle = dialog.getByRole("switch", { name: "Preserve Path" });
			await expect(toggle).not.toBeChecked();
			await dialog.getByText("Preserve Path", { exact: true }).tap();
			await expect(toggle).toBeChecked();
		});
	});
}
