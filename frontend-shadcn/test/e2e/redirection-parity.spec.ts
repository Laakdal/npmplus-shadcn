import type { APIRequestContext, Locator, Page } from "@playwright/test";
import {
	createCustomCertificate,
	createMtlsCertificate,
	createRedirectionHost,
	deleteAllCertificates,
	deleteAllProxyHosts,
	deleteAllRedirectionHosts,
	expect,
} from "./fixtures";
import { chooseOriginal, normalizedRedirectionHosts, saveOriginal, test } from "./original";
import { choose, option, save } from "./proxy-host-dialog";

test.beforeEach(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) {
		await deleteAllRedirectionHosts(target);
		// Proxy hosts left by other specs may use a certificate, and nginx breaks when it goes.
		await deleteAllProxyHosts(target);
		await deleteAllCertificates(target);
	}
});
test.afterAll(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) await deleteAllRedirectionHosts(target);
});

async function storedHost(api: APIRequestContext) {
	const hosts = await normalizedRedirectionHosts(api);
	expect(hosts).toHaveLength(1);
	return hosts[0];
}

const ourDialog = (page: Page) => page.getByRole("dialog", { name: /^(Add|Edit) Redirection Host$/ });

async function openNewOurs(page: Page) {
	await page.goto("/nginx/redirection");
	await page.getByRole("button", { name: "Add Redirection Host" }).first().click();
	const dialog = ourDialog(page);
	await dialog.getByLabel("Domain Names").fill("new.old.example.com");
	await dialog.getByLabel("Forward Domain").fill("target.example.com");
	return dialog;
}

async function openNewOriginal(page: Page): Promise<Locator> {
	await page.goto("/nginx/redirection");
	await page.getByRole("button", { name: "Add Redirection Host" }).first().click();
	const modal = page.locator(".modal.show");
	await modal.locator("#domainNames input").first().fill("new.old.example.com");
	await page.keyboard.press("Enter");
	await modal.locator("#forwardDomainName").fill("target.example.com");
	return modal;
}

async function openEditOriginal(page: Page): Promise<Locator> {
	await page.goto("/nginx/redirection");
	await page
		.getByRole("row", { name: /app\.old\.example\.com/ })
		.getByRole("button")
		.last()
		.click();
	await page.getByRole("link", { name: "Edit" }).click();
	return page.locator(".modal.show");
}

// The original saves an untouched scheme as "auto", which nginx writes as auto://. Ours saves the keep it shows.
test("new host, untouched", async ({ page, api, originalPage, originalApi }) => {
	const dialog = await openNewOurs(page);
	await save(dialog);
	await expect(dialog).toBeHidden();

	await saveOriginal(await openNewOriginal(originalPage));

	const original = await storedHost(originalApi);
	expect(original.forward_scheme).toBe("auto");
	expect(await storedHost(api)).toEqual({ ...original, forward_scheme: "$scheme" });
});

test("new host with every field changed", async ({ page, api, originalPage, originalApi }) => {
	for (const target of [api, originalApi]) await createCustomCertificate(target, "Test certificate");

	const dialog = await openNewOurs(page);
	await choose(page, dialog.getByLabel("Scheme"), "https");
	await choose(page, dialog.getByLabel("HTTP Code"), "302 Moved temporarily");
	await option(dialog, "Preserve Path").click();
	await dialog.getByLabel("Group").fill(" Media ");
	await dialog.getByRole("tab", { name: "TLS" }).click();
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /Test certificate/);
	await option(dialog, "Force HTTPS").click();
	await option(dialog, "HTTP/3 Support").click();
	await option(dialog, "HSTS Enabled").click();
	await option(dialog, "HSTS Subdomains+Preload").click();
	await dialog.getByRole("tab", { name: /^Advanced/ }).click();
	await dialog.getByRole("textbox", { name: "Custom Nginx Configuration" }).fill("add_header X-Test 1;");
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openNewOriginal(originalPage);
	await modal.locator("#forwardScheme").selectOption("https");
	await modal.locator("#forwardHttpCode").selectOption("302");
	await modal.locator("#preservePath").check();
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
	expect(ours).toMatchObject({ forward_http_code: 302, ssl_forced: true, meta: { directory: "Media" } });
});

// The original adds trust_forwarded_proto here, which redirection hosts don't have, so NPMplus refuses the save.
// Ours saves what the original saves when Force HTTPS is left alone.
test("Force HTTPS switched on and off again", async ({ page, api, originalPage, originalApi }) => {
	for (const target of [api, originalApi]) await createCustomCertificate(target, "Test certificate");

	const dialog = await openNewOurs(page);
	await dialog.getByRole("tab", { name: "TLS" }).click();
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /Test certificate/);
	await option(dialog, "Force HTTPS").click();
	await option(dialog, "Force HTTPS").click();
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openNewOriginal(originalPage);
	await modal.locator('a[href="#tab-ssl"]').click();
	await chooseOriginal(originalPage, modal.getByRole("combobox").first(), /Test certificate/);
	await saveOriginal(modal);

	const original = await storedHost(originalApi);
	expect(await storedHost(api)).toEqual({ ...original, forward_scheme: "$scheme" });
});

const seeds: Record<string, Record<string, unknown>> = {
	"scheme auto": { forward_scheme: "auto" },
	"every option": {
		forward_scheme: "$scheme",
		forward_http_code: 307,
		preserve_path: true,
		block_exploits: true,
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
			await createRedirectionHost(target, {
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

		await page.goto("/nginx/redirection");
		await page.getByRole("button", { name: "Edit" }).click();
		await save(ourDialog(page));
		await expect(ourDialog(page)).toBeHidden();

		await saveOriginal(await openEditOriginal(originalPage));

		const original = await storedHost(originalApi);
		// The original turns HTTP/2 on at every save.
		expect(original).toEqual({ ...seeded, http2_support: true });
		const repaired = seed.forward_scheme === "auto" ? { forward_scheme: "$scheme" } : {};
		expect(await storedHost(api)).toEqual({ ...original, ...repaired });
	});
}
