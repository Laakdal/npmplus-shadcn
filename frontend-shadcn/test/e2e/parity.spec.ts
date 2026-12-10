import type { APIRequestContext, Page } from "@playwright/test";
import {
	type ApiProxyHost,
	authFile,
	test as base,
	createAccessList,
	createCustomCertificate,
	createProxyHost,
	deleteAllAccessLists,
	deleteAllCertificates,
	deleteAllProxyHosts,
	expect,
	listProxyHosts,
	ORIGINAL,
} from "./fixtures";
import { choose, openNew, option, proxyHostDialog, save } from "./proxy-host-dialog";

// Each test does the same thing in both UIs and compares what NPMplus stored.
const test = base.extend<{ originalApi: APIRequestContext; originalPage: Page }>({
	originalApi: async ({ playwright }, use) => {
		const api = await playwright.request.newContext({
			baseURL: ORIGINAL,
			ignoreHTTPSErrors: true,
			storageState: authFile("original"),
			extraHTTPHeaders: { connection: "close" },
		});
		await use(api);
		await api.dispose();
	},
	originalPage: async ({ browser }, use) => {
		const context = await browser.newContext({
			baseURL: ORIGINAL,
			ignoreHTTPSErrors: true,
			storageState: authFile("original"),
		});
		await use(await context.newPage());
		await context.close();
	},
});

test.beforeEach(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) {
		await deleteAllProxyHosts(target);
		await deleteAllCertificates(target);
		await deleteAllAccessLists(target);
	}
});

const withoutIds = ({ id: _, npmplus_access_list_ids, ...rest }: ApiProxyHost) => ({
	...rest,
	accessLists: npmplus_access_list_ids.length,
});

async function storedHost(api: APIRequestContext) {
	const hosts = await listProxyHosts(api);
	expect(hosts).toHaveLength(1);
	const { created_on: _, modified_on: __, owner_user_id: ___, certificate_id, locations, ...host } = hosts[0];
	return { ...withoutIds(host), hasCertificate: certificate_id > 0, locations: locations.map(withoutIds) };
}

async function openNewOriginal(page: Page) {
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Add Proxy Host" }).first().click();
	const modal = page.locator(".modal.show");
	await modal.locator("#domainNames input").first().fill("new.example.com");
	await page.keyboard.press("Enter");
	await modal.locator("#forwardHost").fill("10.0.0.9");
	await modal.locator("#forwardPort").fill("8080");
	return modal;
}

async function openNewOurs(page: Page) {
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("new.example.com");
	await dialog.getByLabel("Forward Hostname / IP / Path").fill("10.0.0.9");
	await dialog.getByLabel("Forward Port").fill("8080");
	return dialog;
}

test("new host", async ({ page, api, originalPage, originalApi }) => {
	const dialog = await openNewOurs(page);
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openNewOriginal(originalPage);
	await modal.getByRole("button", { name: "Save" }).click();
	await expect(modal).toBeHidden();

	expect(await storedHost(api)).toEqual(await storedHost(originalApi));
});

test("new host with options", async ({ page, api, originalPage, originalApi }) => {
	const dialog = await openNewOurs(page);
	await choose(page, dialog.getByLabel("Scheme"), "https://");
	await dialog.getByRole("button", { name: "More options" }).click();
	await option(dialog, "Send noindex header").click();
	await option(dialog, "Disable Request Buffering").click();
	await choose(page, dialog.getByLabel("X-Frame-Options"), "DENY");
	await dialog.getByRole("tab", { name: "Custom Locations" }).click();
	await dialog.getByRole("button", { name: "Add Location" }).click();
	const card = dialog.getByRole("group", { name: "Location 1", exact: true });
	await card.getByLabel("Path", { exact: true }).fill("/api");
	await card.getByLabel("Forward Hostname / IP / Path").fill("10.0.0.6");
	await dialog.getByRole("tab", { name: "Advanced" }).click();
	await dialog.getByLabel("Group").fill("Media");
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openNewOriginal(originalPage);
	await modal.locator("#forwardScheme").selectOption("https");
	await modal.locator("#npmplusNoindex").check();
	await modal.locator("#npmplusProxyRequestBuffering").check();
	await modal.locator("#npmplusXFrameOptions").selectOption("DENY");
	await modal.locator('a[href="#tab-locations"]').click();
	await modal.getByRole("button", { name: "Add Location" }).click();
	await modal.getByPlaceholder("/path", { exact: true }).fill("/api");
	await modal.locator('[id^="forwardHost-"]').fill("10.0.0.6");
	await modal.locator('a[href="#tab-advanced"]').click();
	await modal.locator('[id="meta.directory"]').fill("Media");
	await modal.getByRole("button", { name: "Save" }).click();
	await expect(modal).toBeHidden();

	expect(await storedHost(api)).toEqual(await storedHost(originalApi));
});

const everyOption = {
	npmplus_noindex: true,
	npmplus_crowdsec_appsec: true,
	npmplus_proxy_request_buffering: true,
	npmplus_proxy_response_buffering: true,
	npmplus_upstream_compression: true,
	npmplus_disable_uri_sanitisation: true,
	npmplus_spoof_host_header: true,
	npmplus_x_frame_options: "upstream",
	npmplus_auth_request: "authelia",
	npmplus_auth_request_upstream: "http://10.0.0.4:9091",
	caching_enabled: true,
	block_exploits: true,
	allow_websocket_upgrade: false,
};
const directoryListing = { forward_scheme: "path", forward_host: "/data/files", npmplus_fancyindex: true };

for (const [name, options] of Object.entries({ "every option": everyOption, "a directory": directoryListing })) {
	test(`open and save unchanged: ${name}`, async ({ page, api, originalPage, originalApi }) => {
		for (const target of [api, originalApi]) {
			const { id: list } = await createAccessList(target, "Friends");
			const { id: certificate_id } = await createCustomCertificate(target, "Test certificate");
			const access = { npmplus_access_list_type: "custom", npmplus_access_list_ids: [list] };
			await createProxyHost(target, {
				forward_scheme: "https",
				...options,
				...access,
				certificate_id,
				ssl_forced: true,
				npmplus_http3_support: true,
				hsts_enabled: true,
				hsts_subdomains: true,
				http2_support: false,
				trust_forwarded_proto: true,
				advanced_config: "client_max_body_size 1g;",
				npmplus_location_config: "proxy_read_timeout 60s;",
				meta: { directory: "Media" },
				locations: [
					{
						path: "/api",
						location_type: "^~ ",
						npmplus_enabled: false,
						forward_scheme: "http",
						forward_host: "10.0.0.6",
						forward_port: 3000,
						advanced_config: "proxy_read_timeout 60s;",
						...options,
						...access,
					},
				],
			});
		}
		const seeded = await storedHost(api);

		await page.goto("/nginx/proxy");
		await page.getByRole("button", { name: "Edit" }).click();
		await save(proxyHostDialog(page));
		await expect(proxyHostDialog(page)).toBeHidden();

		await originalPage.goto("/nginx/proxy");
		await originalPage
			.getByRole("row", { name: /app\.example\.com/ })
			.getByRole("button")
			.last()
			.click();
		await originalPage.getByRole("link", { name: "Edit" }).click();
		const modal = originalPage.locator(".modal.show");
		await modal.getByRole("button", { name: "Save" }).click();
		await expect(modal).toBeHidden();

		const ours = await storedHost(api);
		expect(ours).toEqual(await storedHost(originalApi));
		// NPMplus turns these two on at every save. Nothing else may change.
		expect(ours).toEqual({ ...seeded, allow_websocket_upgrade: true, http2_support: true });
	});
}
