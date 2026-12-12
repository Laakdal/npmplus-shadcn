import type { Page } from "@playwright/test";
import {
	createDeadHost,
	createProxyHost,
	createStream,
	createUser,
	deleteAllDeadHosts,
	deleteAllProxyHosts,
	deleteAllRedirectionHosts,
	deleteAllStreams,
	deleteUser,
	expect,
	test,
} from "./fixtures";

const cleanUp = async ({ api }: { api: Parameters<typeof deleteAllProxyHosts>[0] }) => {
	await deleteAllProxyHosts(api);
	await deleteAllRedirectionHosts(api);
	await deleteAllStreams(api);
	await deleteAllDeadHosts(api);
};
test.beforeEach(cleanUp);
test.afterAll(cleanUp);

const main = (page: Page) => page.getByRole("main");

async function expectCards(page: Page, names: string[]) {
	const links = main(page).getByRole("link");
	await expect(links).toHaveCount(names.length);
	for (const [index, name] of names.entries()) await expect(links.nth(index)).toHaveAccessibleName(name);
}

test("counts each kind of host, as the original's hosts report does", async ({ page, api }) => {
	await createProxyHost(api, { domain_names: ["app.example.com"] });
	await createProxyHost(api, { domain_names: ["wiki.example.com"] });
	await createStream(api);
	await page.goto("/");
	await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
	await expectCards(page, ["2 Proxy Hosts", "0 Redirection Hosts", "1 Stream", "0 404 Hosts"]);
});

test("each card opens its list", async ({ page }) => {
	for (const [name, path] of [
		["0 Proxy Hosts", "/nginx/proxy"],
		["0 Redirection Hosts", "/nginx/redirection"],
		["0 Streams", "/nginx/stream"],
		["0 404 Hosts", "/nginx/404"],
	]) {
		await page.goto("/");
		await main(page).getByRole("link", { name, exact: true }).click();
		await expect(page).toHaveURL(new RegExp(`${path}$`));
	}
});

test("a new host shows up on the dashboard", async ({ page, api }) => {
	await page.goto("/");
	await expect(main(page).getByRole("link", { name: "0 404 Hosts" })).toBeVisible();
	await createDeadHost(api);
	await page.reload();
	await expect(main(page).getByRole("link", { name: "1 404 Host", exact: true })).toBeVisible();
});

test("a user only sees the cards for what they may view", async ({ api, signInAs }) => {
	const user = await createUser(api, {
		proxy_hosts: "hidden",
		redirection_hosts: "view",
		dead_hosts: "manage",
		streams: "hidden",
	});
	try {
		const page = await (await signInAs(user)).newPage();
		await page.goto("/");
		await expectCards(page, ["0 Redirection Hosts", "0 404 Hosts"]);
	} finally {
		await deleteUser(api, user.id);
	}
});
