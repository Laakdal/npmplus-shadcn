import type { Page } from "@playwright/test";
import {
	createAccessList,
	createCustomCertificate,
	createDeadHost,
	createProxyHost,
	createRedirectionHost,
	createStream,
	deleteAllAccessLists,
	deleteAllCertificates,
	deleteAllDeadHosts,
	deleteAllProxyHosts,
	deleteAllRedirectionHosts,
	deleteAllStreams,
	expect,
	test,
} from "./fixtures";

// The guard fixture already fails a test on a request to another origin or a security policy violation.

test.beforeAll(async ({ api }) => {
	for (const clear of [
		deleteAllProxyHosts,
		deleteAllRedirectionHosts,
		deleteAllDeadHosts,
		deleteAllStreams,
		deleteAllAccessLists,
		deleteAllCertificates,
	])
		await clear(api);
	await createProxyHost(api);
	await createRedirectionHost(api);
	await createDeadHost(api);
	await createStream(api);
	await createAccessList(api, "Every page");
	await createCustomCertificate(api, "Every page");
});

function refusals(page: Page) {
	const refused: string[] = [];
	page.on("console", (message) => {
		if (/Content Security Policy|Refused to/i.test(message.text())) refused.push(message.text());
	});
	return refused;
}

async function expectBundledLook(page: Page) {
	await expect
		.poll(() =>
			page.evaluate(async () => {
				await document.fonts.ready;
				return (
					document.fonts.check('16px "Inter Variable"') &&
					[...document.fonts].some((font) => font.status === "loaded")
				);
			}),
		)
		.toBe(true);
	const icon = page.locator("svg.tabler-icon").first();
	await expect(icon).toBeVisible();
	expect((await icon.boundingBox())?.width).toBeGreaterThan(0);
}

const popups: [path: string, title: RegExp, open: (page: Page) => Promise<void>][] = [];
for (const [path, add, kind] of [
	["/nginx/proxy", "Add Proxy Host", "Proxy Host"],
	["/nginx/redirection", "Add Redirection Host", "Redirection Host"],
	["/nginx/stream", "Add Stream", "Stream"],
	["/nginx/404", "Add 404 Host", "404 Host"],
	["/access", "Add Access List", "Access List"],
	["/users", "Add User", "User"],
] as const) {
	popups.push([
		path,
		new RegExp(`^New ${kind}$|^Add ${kind}$`),
		(page) => page.getByRole("button", { name: add }).first().click(),
	]);
	popups.push([
		path,
		new RegExp(`^Edit ${kind}$`),
		(page) => page.getByRole("button", { name: "Edit" }).first().click(),
	]);
}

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

for (const path of pages) {
	test(`${path} loads Inter and the icons from this site, with its popups, inside the security policy`, async ({
		page,
	}) => {
		const refused = refusals(page);
		await page.goto(path);
		await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
		await expectBundledLook(page);
		for (const [, title, open] of popups.filter(([at]) => at === path)) {
			await open(page);
			const dialog = page.getByRole("dialog", { name: title });
			await expect(dialog).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(dialog).toBeHidden();
		}
		expect(refused).toEqual([]);
	});
}

test("the sign-in page loads Inter and the icons from this site, inside the security policy", async ({
	browser,
	guard,
}) => {
	const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
	await guard.watch(context);
	const page = await context.newPage();
	const refused = refusals(page);
	await page.goto("/");
	await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
	await expectBundledLook(page);
	expect(refused).toEqual([]);
	await context.close();
});

test("certificate and account popups load inside the security policy", async ({ page }) => {
	const refused = refusals(page);
	await page.goto("/certificates");
	await page.getByRole("button", { name: "Add Certificate" }).first().click();
	const items = await page.getByRole("menuitem").allTextContents();
	await page.keyboard.press("Escape");
	expect(items.length).toBeGreaterThan(0);
	for (const item of items) {
		await page.getByRole("button", { name: "Add Certificate" }).first().click();
		await page.getByRole("menuitem", { name: item }).click();
		await expect(page.getByRole("dialog")).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(page.getByRole("dialog")).toBeHidden();
	}
	await page.goto("/");
	await page.getByRole("button", { name: "Account" }).click();
	const account = (await page.getByRole("menuitem").allTextContents()).filter((item) => item !== "Logout");
	await page.keyboard.press("Escape");
	for (const item of account) {
		await page.getByRole("button", { name: "Account" }).click();
		await page.getByRole("menuitem", { name: item }).click();
		await expect(page.getByRole("dialog")).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(page.getByRole("dialog")).toBeHidden();
	}
	expect(refused).toEqual([]);
});
