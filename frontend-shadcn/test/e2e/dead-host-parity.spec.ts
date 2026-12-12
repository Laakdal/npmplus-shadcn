import type { APIRequestContext, Locator, Page } from "@playwright/test";
import {
	createCustomCertificate,
	createDeadHost,
	createMtlsCertificate,
	deleteAllCertificates,
	deleteAllDeadHosts,
	deleteAllProxyHosts,
	expect,
} from "./fixtures";
import { chooseOriginal, normalizedDeadHosts, saveOriginal, test } from "./original";
import { choose, openCard, option, save } from "./proxy-host-dialog";

test.beforeEach(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) {
		await deleteAllDeadHosts(target);
		// Proxy hosts left by other specs may use a certificate, and nginx breaks when it goes.
		await deleteAllProxyHosts(target);
		await deleteAllCertificates(target);
	}
});
test.afterAll(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) await deleteAllDeadHosts(target);
});

async function storedHost(api: APIRequestContext) {
	const hosts = await normalizedDeadHosts(api);
	expect(hosts).toHaveLength(1);
	return hosts[0];
}

const ourDialog = (page: Page) => page.getByRole("dialog", { name: /^(Add|Edit) 404 Host$/ });

async function openNewOurs(page: Page) {
	await page.goto("/nginx/404");
	await page.getByRole("button", { name: "Add 404 Host" }).first().click();
	const dialog = ourDialog(page);
	await dialog.getByLabel("Domain Names").fill("new.gone.example.com");
	return dialog;
}

async function openNewOriginal(page: Page): Promise<Locator> {
	await page.goto("/nginx/404");
	await page.getByRole("button", { name: "Add 404 Host" }).first().click();
	const modal = page.locator(".modal.show");
	await modal.locator("#domainNames input").first().fill("new.gone.example.com");
	await page.keyboard.press("Enter");
	return modal;
}

async function openEditOriginal(page: Page): Promise<Locator> {
	await page.goto("/nginx/404");
	await page
		.getByRole("row", { name: /app\.gone\.example\.com/ })
		.getByRole("button")
		.last()
		.click();
	await page.getByRole("link", { name: "Edit" }).click();
	return page.locator(".modal.show");
}

test("new host, untouched", async ({ page, api, originalPage, originalApi }) => {
	const dialog = await openNewOurs(page);
	await save(dialog);
	await expect(dialog).toBeHidden();

	await saveOriginal(await openNewOriginal(originalPage));

	expect(await storedHost(api)).toEqual(await storedHost(originalApi));
});

test("new host with every field changed", async ({ page, api, originalPage, originalApi }) => {
	for (const target of [api, originalApi]) await createCustomCertificate(target, "Test certificate");

	const dialog = await openNewOurs(page);
	await dialog.getByLabel("Group").fill(" Media ");
	await openCard(dialog, "TLS");
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /Test certificate/);
	await option(dialog, "Force HTTPS").click();
	await option(dialog, "HTTP/3 Support").click();
	await option(dialog, "HSTS Enabled").click();
	await option(dialog, "HSTS Subdomains+Preload").click();
	await openCard(dialog, "Advanced");
	await dialog.getByRole("textbox", { name: "Custom Nginx Configuration" }).fill("add_header X-Test 1;");
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openNewOriginal(originalPage);
	await modal.locator('a[href="#tab-ssl"]').click();
	await chooseOriginal(originalPage, modal.getByRole("combobox").first(), /Test certificate/);
	await modal.getByRole("checkbox", { name: "Force HTTPS" }).check();
	await modal.getByRole("checkbox", { name: "HTTP/3 Support" }).check();
	await modal.getByRole("checkbox", { name: "HSTS Enabled" }).check();
	await modal.getByRole("checkbox", { name: "HSTS Subdomains+Preload" }).check();
	await modal.locator('a[href="#tab-advanced"]').click();
	await modal.getByRole("textbox").first().fill("add_header X-Test 1;");
	await modal.locator('[id="meta.directory"]').fill(" Media ");
	await saveOriginal(modal);

	const ours = await storedHost(api);
	expect(ours).toEqual(await storedHost(originalApi));
	expect(ours).toMatchObject({ ssl_forced: true, hsts_subdomains: true, meta: { directory: "Media" } });
});

// The original adds trust_forwarded_proto here, which 404 hosts don't have, so NPMplus refuses the save.
// Ours saves what the original saves when Force HTTPS is left alone.
test("Force HTTPS switched on and off again", async ({ page, api, originalPage, originalApi }) => {
	for (const target of [api, originalApi]) await createCustomCertificate(target, "Test certificate");

	const dialog = await openNewOurs(page);
	await openCard(dialog, "TLS");
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /Test certificate/);
	await option(dialog, "Force HTTPS").click();
	await option(dialog, "Force HTTPS").click();
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openNewOriginal(originalPage);
	await modal.locator('a[href="#tab-ssl"]').click();
	await chooseOriginal(originalPage, modal.getByRole("combobox").first(), /Test certificate/);
	await saveOriginal(modal);

	expect(await storedHost(api)).toEqual(await storedHost(originalApi));
});

const seeds = {
	defaults: {},
	"every option": {
		http2_support: false,
		ssl_forced: true,
		npmplus_http3_support: true,
		hsts_enabled: true,
		hsts_subdomains: true,
		advanced_config: "add_header X-Test 1;",
	},
};

for (const [name, seed] of Object.entries(seeds)) {
	test(`open and save unchanged: ${name}`, async ({ page, api, originalPage, originalApi }) => {
		for (const target of [api, originalApi]) {
			const { id: certificate_id } = await createCustomCertificate(target, "Test certificate");
			const { id: mtls } = await createMtlsCertificate(target, "Client CA");
			await createDeadHost(target, {
				...seed,
				certificate_id,
				meta: {
					directory: "Media",
					npmplus_mtls_certificate_id: mtls,
					npmplus_mtls_verify_client_optional: true,
				},
			});
		}
		const seeded = await storedHost(api);

		await page.goto("/nginx/404");
		await page.getByRole("button", { name: "Edit" }).click();
		await save(ourDialog(page));
		await expect(ourDialog(page)).toBeHidden();

		await saveOriginal(await openEditOriginal(originalPage));

		const ours = await storedHost(api);
		expect(ours).toEqual(await storedHost(originalApi));
		// Unlike the other host popups, the original's 404 popup keeps HTTP/2 as saved, so nothing changes.
		expect(ours).toEqual(seeded);
	});
}
