import type { APIRequestContext, Locator } from "@playwright/test";
import {
	createAccessList,
	createCustomCertificate,
	createMtlsCertificate,
	createProxyHost,
	deleteAllAccessLists,
	deleteAllCertificates,
	deleteAllProxyHosts,
	expect,
} from "./fixtures";
import { chooseOriginal, normalizedHosts, openEditOriginal, openNewOriginal, saveOriginal, test } from "./original";
import { cardHeader, cardPanel, choose, openCard, option, proxyHostDialog, save } from "./proxy-host-dialog";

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

/** A custom location's own options; the host's are in the Options card. */
async function openMore(scope: Locator) {
	const button = scope.getByRole("button", { name: "More options" });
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
	await openCard(dialog, "Options");
	await option(dialog, "Disable URI Sanitisation, not recommended").click();
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openNewOriginal(originalPage, "home.example.com");
	await modal.locator("#forwardScheme").selectOption("https");
	await modal.locator("#forwardHost").fill("127.0.0.1");
	await modal.locator("#forwardPort").fill("81");
	await modal.locator("#npmplusDisableUriSanitisation").check();
	await saveOriginal(modal);

	expect(await normalizedHosts(api)).toEqual(await normalizedHosts(originalApi));

	await page.goto("/nginx/proxy");
	await page
		.getByRole("row", { name: /home\.example\.com/ })
		.getByRole("button", { name: "Edit" })
		.click();
	await expect(cardHeader(dialog, /^Options/)).toHaveAttribute("aria-expanded", "true");
});

test("every option, TLS with mTLS, and a changed location", async ({ page, api, originalPage, originalApi }) => {
	test.slow();
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Edit" }).click();
	const dialog = proxyHostDialog(page);
	await openCard(dialog, "Options");
	// The seeded custom location opens its card too, with the same switches, so stay inside the host's Options.
	const options = cardPanel(dialog, /^Options/);
	for (const name of switches) {
		const control = option(options, name);
		if (!(await control.isChecked())) await control.click();
	}
	await choose(page, options.getByRole("combobox", { name: "X-Frame-Options", exact: true }), "upstream");
	await choose(page, options.getByRole("combobox", { name: "Auth Request", exact: true }), "authelia (modern)");
	await options.getByRole("textbox", { name: "Auth Request Upstream" }).fill("http://10.0.0.4:9091");
	await openCard(dialog, /^Custom Locations/);
	const card = dialog.getByRole("group", { name: "Location 1", exact: true });
	await choose(page, card.getByRole("combobox", { name: "Match" }), "~*");
	await openMore(card);
	await option(card, "Send noindex header and block some user agents").click();
	await openCard(dialog, "TLS");
	await option(dialog, "HTTP/3 Support").click();
	await option(dialog, "HSTS Subdomains+Preload").click();
	await choose(page, dialog.getByRole("combobox", { name: "mTLS Certificate", exact: true }), /^Client CA/);
	await option(dialog, "Make mTLS Optional").click();
	await openCard(dialog, /^Advanced/);
	await dialog.getByRole("textbox", { name: "Custom Nginx Configuration" }).fill("client_max_body_size 2g;");
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openEditOriginal(originalPage, "app.example.com");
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

	expect(await normalizedHosts(api)).toEqual(await normalizedHosts(originalApi));
});

test("a directory listing", async ({ page, api, originalPage, originalApi }) => {
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Edit" }).click();
	const dialog = proxyHostDialog(page);
	// The seeded host's custom location has a Scheme box too, further down.
	await choose(page, dialog.getByRole("combobox", { name: "Scheme", exact: true }).first(), "path:");
	await dialog.getByRole("textbox", { name: "Forward Hostname / IP / Path" }).first().fill("/data/files");
	await openCard(dialog, "Options");
	await option(cardPanel(dialog, /^Options/), "Enable fancyindex").click();
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openEditOriginal(originalPage, "app.example.com");
	await modal.locator("#forwardScheme").selectOption("path");
	await modal.locator("#forwardHost").fill("/data/files");
	await modal.locator("#npmplusFancyindex").check();
	await saveOriginal(modal);

	expect(await normalizedHosts(api)).toEqual(await normalizedHosts(originalApi));
});
