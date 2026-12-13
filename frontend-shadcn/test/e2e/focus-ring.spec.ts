import type { APIRequestContext, Page } from "@playwright/test";
import {
	createAccessList,
	createCustomCertificate,
	createDeadHost,
	createProxyHost,
	createRedirectionHost,
	createStream,
	createUser,
	deleteAllAccessLists,
	deleteAllCertificates,
	deleteAllDeadHosts,
	deleteAllProxyHosts,
	deleteAllRedirectionHosts,
	deleteAllStreams,
	deleteUser,
	expect,
	test,
} from "./fixtures";
import { type FocusProblem, walkTabOrder } from "./focus-walk";

const pages = [
	"/",
	"/nginx/proxy",
	"/nginx/redirection",
	"/nginx/404",
	"/nginx/stream",
	"/access",
	"/certificates",
	"/users",
	"/audit-log",
	"/settings",
];

const addPopups: [string, string][] = [
	["/nginx/proxy", "Add Proxy Host"],
	["/nginx/redirection", "Add Redirection Host"],
	["/nginx/404", "Add 404 Host"],
	["/nginx/stream", "Add Stream"],
	["/access", "Add Access List"],
	["/users", "Add User"],
];

const certificatePopups = ["Certbot via HTTP", "Certbot via DNS", "Custom Certificate", "mTLS"];

const popup = "[role=dialog], [role=alertdialog]";

const floors = [
	{
		where: "/settings",
		element: /^span\[role=radio\]/,
		floor: 2.9,
		why: "the checked Settings card's tint leaves Cloudflare's blue at 2.98:1",
	},
];

const report = (where: string, problems: FocusProblem[]) =>
	problems
		.filter(
			({ element, contrast }) =>
				!floors.some(
					(rule) => rule.where === where && rule.element.test(element) && (contrast ?? 0) >= rule.floor,
				),
		)
		.map(({ element, problem }) => `${where}: ${element} ${problem}`);

let userId = 0;

async function clear(api: APIRequestContext) {
	await deleteAllProxyHosts(api);
	await deleteAllRedirectionHosts(api);
	await deleteAllDeadHosts(api);
	await deleteAllStreams(api);
	await deleteAllAccessLists(api);
	await deleteAllCertificates(api);
}

test.beforeAll(async ({ api }) => {
	await clear(api);
	await createProxyHost(api, { domain_names: ["walk.example.com"] });
	await createRedirectionHost(api, { domain_names: ["walk.old.example.com"] });
	await createDeadHost(api, { domain_names: ["walk.gone.example.com"] });
	await createStream(api, { incoming_port: "9190" });
	await createAccessList(api, "Walk list");
	await createCustomCertificate(api, "Walk certificate");
	userId = (await createUser(api, {})).id;
});

test.afterAll(async ({ api }) => {
	await clear(api);
	if (userId) await deleteUser(api, userId);
});

async function walkPopup(page: Page, where: string, problems: string[]) {
	await page.getByRole("dialog").waitFor();
	await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
	const walked = await walkTabOrder(page, { within: popup });
	problems.push(...report(where, walked.problems));
}

for (const theme of ["dark", "light"]) {
	test(`every page and popup shows a clear focus ring on each stop, in ${theme}`, async ({ page }) => {
		test.setTimeout(300_000);
		await page.addInitScript((value) => localStorage.setItem("npmplus-theme", value), theme);
		const problems: string[] = [];
		for (const path of pages) {
			await page.goto(path);
			await page.locator("main").waitFor();
			await page.waitForLoadState("networkidle");
			const walked = await walkTabOrder(page);
			problems.push(...report(path, walked.problems));
		}
		for (const [path, button] of addPopups) {
			await page.goto(path);
			await page.getByRole("button", { name: button }).first().click();
			await walkPopup(page, button, problems);
		}
		await page.goto("/certificates");
		for (const item of certificatePopups) {
			await page.getByRole("button", { name: "Add Certificate" }).first().click();
			await page.getByRole("menuitem", { name: item }).click();
			await walkPopup(page, item, problems);
			await page.keyboard.press("Escape");
			await expect(page.getByRole("dialog")).toBeHidden();
		}
		expect(problems).toEqual([]);
	});
}
