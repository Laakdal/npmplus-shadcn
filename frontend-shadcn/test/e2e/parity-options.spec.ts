import { readFileSync } from "node:fs";
import type { APIRequestContext, Locator, Page } from "@playwright/test";
import {
	type ApiProxyHost,
	authFile,
	test as base,
	certFile,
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
import { choose, option, proxyHostDialog, save } from "./proxy-host-dialog";

// Options changed through each UI, then compared as NPMplus stored them.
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

/** An mTLS client CA: the certificate alone, under provider "mtls". */
async function createMtlsCertificate(api: APIRequestContext, name: string): Promise<{ id: number }> {
	const created = await api.post("/api/nginx/certificates", { data: { provider: "mtls", nice_name: name } });
	expect(created.ok()).toBe(true);
	const certificate = await created.json();
	const upload = await api.post(`/api/nginx/certificates/${certificate.id}/upload`, {
		multipart: {
			certificate: {
				name: "cert.pem",
				mimeType: "application/x-pem-file",
				buffer: readFileSync(certFile("cert.pem")),
			},
		},
	});
	expect(upload.ok()).toBe(true);
	return certificate;
}

async function seed(api: APIRequestContext) {
	await deleteAllProxyHosts(api);
	await deleteAllCertificates(api);
	await deleteAllAccessLists(api);
	const { id: list } = await createAccessList(api, "Friends");
	const { id: certificate_id } = await createCustomCertificate(api, "Test certificate");
	await createMtlsCertificate(api, "Client CA");
	await createProxyHost(api, {
		forward_scheme: "https",
		forward_host: "10.0.0.7",
		forward_port: 8443,
		certificate_id,
		ssl_forced: true,
		hsts_enabled: true,
		npmplus_access_list_type: "custom",
		npmplus_access_list_ids: [list],
		locations: [
			{
				path: "/api",
				forward_scheme: "http",
				forward_host: "10.0.0.6",
				forward_port: 3000,
				npmplus_access_list_type: "global",
				npmplus_access_list_ids: [],
			},
		],
	});
}

test.beforeEach(async ({ api, originalApi }) => {
	await seed(api);
	await seed(originalApi);
});

/** Stored hosts without ids or times, with certificates and access lists by name (ids differ between containers). */
async function storedHosts(api: APIRequestContext) {
	const names = async (url: string, key: string) =>
		Object.fromEntries(((await (await api.get(url)).json()) as ApiProxyHost[]).map((item) => [item.id, item[key]]));
	const certificates = await names("/api/nginx/certificates", "nice_name");
	const lists = await names("/api/nginx/access-lists", "name");
	const byName = (ids: number[] = []) => ids.map((id) => lists[id]).sort();
	return (await listProxyHosts(api))
		.map(
			({
				id: _,
				created_on: __,
				modified_on: ___,
				owner_user_id: ____,
				certificate_id,
				npmplus_access_list_ids,
				meta,
				locations,
				...host
			}): ApiProxyHost => ({
				...host,
				certificate: certificates[certificate_id] ?? certificate_id,
				npmplus_access_list_ids: byName(npmplus_access_list_ids),
				meta: {
					...meta,
					npmplus_mtls_certificate_id:
						certificates[meta.npmplus_mtls_certificate_id] ?? meta.npmplus_mtls_certificate_id,
				},
				locations: locations.map(({ npmplus_access_list_ids: ids, ...location }: ApiProxyHost) => ({
					...location,
					npmplus_access_list_ids: byName(ids),
				})),
			}),
		)
		.sort((a, b) => a.domain_names.join().localeCompare(b.domain_names.join()));
}

/** react-select ignores clicks on its input, which sits under the placeholder. */
async function chooseOriginal(page: Page, select: Locator, name: RegExp) {
	await select.focus();
	await page.keyboard.press("ArrowDown");
	await page.getByRole("listbox").getByRole("option", { name }).first().click();
}

/** Opens "More options" unless it already starts open, as it does when a setting inside is in use. */
async function openMore(scope: Locator) {
	const button = scope.getByRole("button", { name: "More options" }).first();
	if ((await button.getAttribute("aria-expanded")) !== "true") await button.click();
}

const switches = [
	"Send noindex header and block some user agents",
	"Disable Crowdsec Appsec",
	"Disable Request Buffering",
	"Disable Response Buffering",
	"Enable compression by upstream, not recommended",
	"Spoof Host Header, not recommended",
];

async function openOriginal(page: Page, host: string) {
	await page.goto("/nginx/proxy");
	await page
		.getByRole("row", { name: new RegExp(host.replace(/\./g, "\\.")) })
		.getByRole("button")
		.last()
		.click();
	await page.getByRole("link", { name: "Edit" }).click();
	return page.locator(".modal.show");
}

async function saveOriginal(modal: Locator) {
	await modal.getByRole("button", { name: "Save" }).click();
	await expect(modal).toBeHidden();
}

test("a host for the admin page: https to 127.0.0.1:81 with URI sanitisation disabled", async ({
	page,
	api,
	originalPage,
	originalApi,
}) => {
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Add Proxy Host" }).click();
	const dialog = proxyHostDialog(page);
	await dialog.getByLabel("Domain Names").fill("home.example.com");
	await choose(page, dialog.getByRole("combobox", { name: "Scheme", exact: true }), "https://");
	await dialog.getByRole("textbox", { name: "Forward Hostname / IP / Path" }).fill("127.0.0.1");
	await dialog.getByRole("textbox", { name: "Forward Port" }).fill("81");
	await openMore(dialog);
	await option(dialog, "Disable URI Sanitisation, not recommended").click();
	await save(dialog);
	await expect(dialog).toBeHidden();

	await originalPage.goto("/nginx/proxy");
	await originalPage.getByRole("button", { name: "Add Proxy Host" }).first().click();
	const modal = originalPage.locator(".modal.show");
	await modal.locator("#domainNames input").first().fill("home.example.com");
	await originalPage.keyboard.press("Enter");
	await modal.locator("#forwardScheme").selectOption("https");
	await modal.locator("#forwardHost").fill("127.0.0.1");
	await modal.locator("#forwardPort").fill("81");
	await modal.locator("#npmplusDisableUriSanitisation").check();
	await saveOriginal(modal);

	expect(await storedHosts(api)).toEqual(await storedHosts(originalApi));

	// Reopened, the option is in view.
	await page.goto("/nginx/proxy");
	await page
		.getByRole("row", { name: /home\.example\.com/ })
		.getByRole("button", { name: "Edit" })
		.click();
	await expect(dialog.getByRole("button", { name: "More options" })).toHaveAttribute("aria-expanded", "true");
});

test("every option, TLS with mTLS, and a changed location", async ({ page, api, originalPage, originalApi }) => {
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Edit" }).click();
	const dialog = proxyHostDialog(page);
	await openMore(dialog);
	for (const name of switches) {
		const control = option(dialog, name);
		if (!(await control.isChecked())) await control.click();
	}
	await choose(page, dialog.getByRole("combobox", { name: "X-Frame-Options", exact: true }), "upstream");
	await choose(page, dialog.getByRole("combobox", { name: "Auth Request", exact: true }), "authelia (modern)");
	await dialog.getByRole("textbox", { name: "Auth Request Upstream" }).fill("http://10.0.0.4:9091");
	await dialog.getByRole("tab", { name: /^Custom Locations/ }).click();
	const card = dialog.getByRole("group", { name: "Location 1", exact: true });
	await choose(page, card.getByRole("combobox", { name: "Match" }), "~*");
	await openMore(card);
	await option(card, "Send noindex header and block some user agents").click();
	await dialog.getByRole("tab", { name: "TLS" }).click();
	await option(dialog, "HTTP/3 Support").click();
	await option(dialog, "HSTS Subdomains+Preload").click();
	await choose(page, dialog.getByRole("combobox", { name: "mTLS Certificate", exact: true }), /^Client CA/);
	await option(dialog, "Make mTLS Optional").click();
	await dialog.getByRole("tab", { name: /^Advanced/ }).click();
	await dialog.getByRole("textbox", { name: "Custom Nginx Configuration" }).fill("client_max_body_size 2g;");
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openOriginal(originalPage, "app.example.com");
	for (const name of switches) await modal.getByRole("checkbox", { name, exact: true }).check();
	await modal.locator("#npmplusXFrameOptions").selectOption("upstream");
	await modal.locator("#npmplusAuthRequest").selectOption({ label: "authelia (modern)" });
	await modal.locator("#npmplusAuthRequestUpstream").fill("http://10.0.0.4:9091");
	await modal.locator('a[href="#tab-locations"]').click();
	await modal.locator('[id^="locationType-"]').selectOption({ label: "~*" });
	await modal.locator('[id^="npmplusNoindex-"]').check();
	await modal.locator('a[href="#tab-ssl"]').click();
	await modal.getByRole("checkbox", { name: "HTTP/3 Support" }).check();
	await modal.getByRole("checkbox", { name: "HSTS Subdomains+Preload" }).check();
	await chooseOriginal(originalPage, modal.getByRole("combobox").last(), /^Client CA/);
	await modal.getByRole("checkbox", { name: "Make mTLS Optional" }).check();
	await modal.locator('a[href="#tab-advanced"]').click();
	await modal.getByRole("textbox").first().fill("client_max_body_size 2g;");
	await saveOriginal(modal);

	expect(await storedHosts(api)).toEqual(await storedHosts(originalApi));
});

test("a directory listing", async ({ page, api, originalPage, originalApi }) => {
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Edit" }).click();
	const dialog = proxyHostDialog(page);
	await choose(page, dialog.getByRole("combobox", { name: "Scheme", exact: true }), "path:");
	await dialog.getByRole("textbox", { name: "Forward Hostname / IP / Path" }).fill("/data/files");
	await openMore(dialog);
	await option(dialog, "Enable fancyindex").click();
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openOriginal(originalPage, "app.example.com");
	await modal.locator("#forwardScheme").selectOption("path");
	await modal.locator("#forwardHost").fill("/data/files");
	await modal.locator("#npmplusFancyindex").check();
	await saveOriginal(modal);

	expect(await storedHosts(api)).toEqual(await storedHosts(originalApi));
});
