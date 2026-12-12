import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { catchLetsEncrypt } from "./certificate-test-helpers";
import { certFile, createCustomCertificate, deleteAllCertificates, deleteAllProxyHosts, expect } from "./fixtures";
import { chooseOriginal, saveOriginal, test } from "./original";
import { save } from "./proxy-host-dialog";

test.beforeEach(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) {
		await deleteAllProxyHosts(target);
		await deleteAllCertificates(target);
	}
});
test.afterAll(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) await deleteAllCertificates(target);
});

/** The stored certificates without IDs, dates or owner. */
async function stored(api: APIRequestContext) {
	const certificates = await (await api.get("/api/nginx/certificates")).json();
	return certificates.map(({ provider, nice_name, domain_names, expires_on, meta }: Record<string, unknown>) => ({
		provider,
		nice_name,
		domain_names,
		expires_on,
		meta,
	}));
}

async function openOurs(page: Page, item: string, title: string) {
	await page.goto("/certificates");
	await page.getByRole("button", { name: "Add Certificate" }).first().click();
	await page.getByRole("menuitem", { name: item }).click();
	return page.getByRole("dialog", { name: title });
}

async function openOriginal(page: Page, item: string) {
	await page.goto("/certificates");
	await page.getByRole("button", { name: "Add Certificate" }).first().click();
	await page.getByRole("link", { name: item, exact: true }).click();
	return page.locator(".modal.show");
}

async function uploadOriginal(modal: Locator, name: string | undefined, key: boolean) {
	if (name) await modal.locator("#niceName").fill(name);
	await modal.locator("#certificate").setInputFiles(certFile("cert.pem"));
	if (key) await modal.locator("#certificateKey").setInputFiles(certFile("key.pem"));
}

async function uploadOurs(dialog: Locator, name: string | undefined, key: boolean) {
	if (name) await dialog.getByLabel("Name").fill(name);
	await dialog.getByLabel("Certificate", { exact: true }).setInputFiles(certFile("cert.pem"));
	if (key) await dialog.getByLabel("Certificate Key").setInputFiles(certFile("key.pem"));
}

test("a custom certificate is stored as the original stores it", async ({ page, api, originalPage, originalApi }) => {
	const dialog = await openOurs(page, "Custom Certificate", "Add Custom Certificate");
	await uploadOurs(dialog, "Office", true);
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openOriginal(originalPage, "Custom Certificate");
	await uploadOriginal(modal, "Office", true);
	await saveOriginal(modal);

	expect(await stored(api)).toHaveLength(1);
	expect(await stored(api)).toEqual(await stored(originalApi));
});

test("an mTLS CA is stored as the original stores it", async ({ page, api, originalPage, originalApi }) => {
	const dialog = await openOurs(page, "mTLS", "Add Custom Certificate");
	await uploadOurs(dialog, "Clients", false);
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openOriginal(originalPage, "mTLS");
	await uploadOriginal(modal, "Clients", false);
	await saveOriginal(modal);

	expect(await stored(api)).toMatchObject([{ provider: "mtls" }]);
	expect(await stored(api)).toEqual(await stored(originalApi));
});

test("replacing a custom certificate's files keeps what the original keeps", async ({
	page,
	api,
	originalPage,
	originalApi,
}) => {
	for (const target of [api, originalApi]) await createCustomCertificate(target, "Office");

	await page.goto("/certificates");
	await page.getByRole("button", { name: "Edit" }).click();
	const dialog = page.getByRole("dialog", { name: "Edit Custom Certificate" });
	await uploadOurs(dialog, undefined, true);
	await save(dialog);
	await expect(dialog).toBeHidden();

	await originalPage.goto("/certificates");
	await originalPage
		.getByRole("row", { name: /Office/ })
		.getByRole("button")
		.last()
		.click();
	await originalPage.getByRole("link", { name: "Edit" }).click();
	const modal = originalPage.locator(".modal.show");
	await expect(modal.locator("#niceName")).toBeDisabled();
	await uploadOriginal(modal, undefined, true);
	await saveOriginal(modal);

	expect(await stored(api)).toEqual(await stored(originalApi));
});

test("Let's Encrypt by HTTP sends the original's request", async ({ page, originalPage }) => {
	const ours = await catchLetsEncrypt(page);
	const original = await catchLetsEncrypt(originalPage);

	const dialog = await openOurs(page, "Certbot via HTTP", "Add Certbot via HTTP");
	await dialog.getByLabel("Domain Names").fill("web.example.com www.web.example.com");
	await dialog.getByLabel("Domain Names").press("Enter");
	await dialog.getByRole("switch", { name: "Reuse Key (not recommended)" }).click();
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openOriginal(originalPage, "Certbot via HTTP");
	for (const domain of ["web.example.com", "www.web.example.com"]) {
		await modal.locator("#domainNames input").first().fill(domain);
		await originalPage.keyboard.press("Enter");
	}
	await modal.getByText("Reuse Key (not recommended)").click();
	await saveOriginal(modal);

	expect(ours).toHaveLength(1);
	expect(ours).toEqual(original);
});

test("Let's Encrypt by DNS sends the original's request", async ({ page, originalPage }) => {
	const ours = await catchLetsEncrypt(page);
	const original = await catchLetsEncrypt(originalPage);

	const dialog = await openOurs(page, "Certbot via DNS", "Add Certbot via DNS");
	await dialog.getByLabel("Domain Names").fill("*.dns.example.com");
	await dialog.getByLabel("Domain Names").press("Enter");
	await dialog.getByLabel("DNS Provider").click();
	await page.getByRole("combobox", { name: "Search" }).fill("cloudfl");
	await page.getByRole("option", { name: "Cloudflare" }).click();
	await dialog.getByLabel("Credentials File Content").fill("dns_cloudflare_api_token=abc");
	await dialog.getByLabel("Propagation Seconds").fill("30");
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openOriginal(originalPage, "Certbot via DNS");
	await modal.locator("#domainNames input").first().fill("*.dns.example.com");
	await originalPage.keyboard.press("Enter");
	await chooseOriginal(originalPage, modal.locator("#dnsProvider input[role=combobox]"), /^Cloudflare$/);
	await modal.locator("#dnsProviderCredentials").fill("dns_cloudflare_api_token=abc");
	await modal.locator("#propagationSeconds").fill("30");
	await saveOriginal(modal);

	expect(ours).toHaveLength(1);
	expect(ours).toEqual(original);
});
