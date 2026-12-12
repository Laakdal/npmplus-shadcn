import type { APIRequestContext, Page } from "@playwright/test";
import { catchLetsEncrypt } from "./certificate-test-helpers";
import {
	certFile,
	createCustomCertificate,
	deleteAllCertificates,
	deleteAllProxyHosts,
	expect,
	test,
} from "./fixtures";
import { save } from "./proxy-host-dialog";

test.beforeEach(async ({ api }) => {
	await deleteAllProxyHosts(api);
	await deleteAllCertificates(api);
});
test.afterAll(async ({ api }) => {
	await deleteAllCertificates(api);
});

const listCertificates = async (api: APIRequestContext) => (await api.get("/api/nginx/certificates")).json();

async function openNew(page: Page, item: string | RegExp, title: string) {
	await page.goto("/certificates");
	await page.getByRole("button", { name: "Add Certificate" }).first().click();
	await page.getByRole("menuitem", { name: item }).click();
	return page.getByRole("dialog", { name: title });
}

test("a custom certificate needs a name, the certificate and its key", async ({ page, api }) => {
	const dialog = await openNew(page, "Custom Certificate", "Add Custom Certificate");
	await expect(dialog).toContainText("Key files protected with a passphrase are not supported.");
	await save(dialog);
	await expect(dialog.getByText("This is required")).toHaveCount(3);
	await expect(dialog.getByLabel("Intermediate Certificate")).not.toHaveAttribute("aria-invalid", "true");
	expect(await listCertificates(api)).toEqual([]);
});

test("uploads a custom certificate and lists it", async ({ page, api }) => {
	const dialog = await openNew(page, "Custom Certificate", "Add Custom Certificate");
	await dialog.getByLabel("Name").fill("Office");
	await dialog.getByLabel("Certificate", { exact: true }).setInputFiles(certFile("cert.pem"));
	await dialog.getByLabel("Certificate Key").setInputFiles(certFile("key.pem"));
	await save(dialog);
	await expect(dialog).toBeHidden();
	const [cert] = await listCertificates(api);
	expect(cert).toMatchObject({ provider: "other", nice_name: "Office", domain_names: ["*.example.com"] });
	await expect(page.getByRole("row", { name: /Custom Certificate/ })).toContainText("*.example.com");
});

test("a key given as the certificate shows the server's error and saves nothing", async ({ page, api }) => {
	const dialog = await openNew(page, "Custom Certificate", "Add Custom Certificate");
	await dialog.getByLabel("Name").fill("Wrong");
	await dialog.getByLabel("Certificate", { exact: true }).setInputFiles(certFile("key.pem"));
	await dialog.getByLabel("Certificate Key").setInputFiles(certFile("key.pem"));
	await save(dialog);
	await expect(dialog.getByRole("alert")).toBeVisible();
	await expect(dialog).toBeVisible();
	expect(await listCertificates(api)).toEqual([]);
});

test("an intermediate certificate shows the server's refusal, as NPMplus takes only the certificate and key", async ({
	page,
	api,
}) => {
	const dialog = await openNew(page, "Custom Certificate", "Add Custom Certificate");
	await dialog.getByLabel("Name").fill("Chain");
	await dialog.getByLabel("Certificate", { exact: true }).setInputFiles(certFile("cert.pem"));
	await dialog.getByLabel("Certificate Key").setInputFiles(certFile("key.pem"));
	await dialog.getByLabel("Intermediate Certificate").setInputFiles(certFile("cert.pem"));
	await save(dialog);
	await expect(dialog.getByRole("alert")).toContainText("only certificate and certificate_key files are allowed");
	expect(await listCertificates(api)).toEqual([]);
});

test("an mTLS CA needs no key", async ({ page, api }) => {
	const dialog = await openNew(page, "mTLS", "Add Custom Certificate");
	await expect(dialog.getByLabel("Certificate Key")).toHaveCount(0);
	await dialog.getByLabel("Name").fill("Clients");
	await dialog.getByLabel("Certificate", { exact: true }).setInputFiles(certFile("cert.pem"));
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect(await listCertificates(api)).toMatchObject([{ provider: "mtls", nice_name: "Clients" }]);
});

test("editing keeps the name locked and replaces the files", async ({ page, api }) => {
	const { id } = await createCustomCertificate(api, "Office");
	const before = (await listCertificates(api))[0];
	await page.goto("/certificates");
	await page
		.getByRole("row", { name: /Custom Certificate/ })
		.getByRole("button", { name: "Edit" })
		.click();
	const dialog = page.getByRole("dialog", { name: "Edit Custom Certificate" });
	await expect(dialog.getByLabel("Name")).toHaveValue("Office");
	await expect(dialog.getByLabel("Name")).toBeDisabled();
	await dialog.getByLabel("Certificate", { exact: true }).setInputFiles(certFile("cert.pem"));
	await dialog.getByLabel("Certificate Key").setInputFiles(certFile("key.pem"));
	await save(dialog);
	await expect(dialog).toBeHidden();
	const after = await listCertificates(api);
	expect(after).toHaveLength(1);
	expect(after[0]).toMatchObject({ id, nice_name: "Office", expires_on: before.expires_on });
});

test("Let's Encrypt by HTTP: no wildcards, a Test button, and the original's payload", async ({ page }) => {
	const sent = await catchLetsEncrypt(page);
	const dialog = await openNew(page, "Certbot via HTTP", "Add Certbot via HTTP");
	await expect(dialog).toContainText("These domains must be already configured to point to this installation.");
	await expect(dialog.getByLabel("DNS Provider")).toHaveCount(0);
	const test = dialog.getByRole("button", { name: "Test" });
	await expect(test).toBeDisabled();

	const domains = dialog.getByLabel("Domain Names");
	await domains.fill("*.web.example.com");
	await domains.press("Enter");
	await save(dialog);
	await expect(dialog.getByText("Invalid domain: *.web.example.com")).toBeVisible();
	expect(sent).toEqual([]);
	await domains.fill("web.example.com");
	await domains.press("Enter");
	await test.click();
	await expect(dialog).toContainText("Test Results");
	await expect(dialog).toContainText("Your server is reachable and creating certificates should be possible.");

	await dialog.getByRole("switch", { name: "Reuse Key (not recommended)" }).click();
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect(sent).toEqual([{ domain_names: ["web.example.com"], provider: "letsencrypt", meta: { reuse_key: true } }]);
});

test("Let's Encrypt by DNS: wildcards, the provider's credentials and no Test button", async ({ page }) => {
	const sent = await catchLetsEncrypt(page);
	const dialog = await openNew(page, "Certbot via DNS", "Add Certbot via DNS");
	await expect(dialog.getByRole("button", { name: "Test" })).toHaveCount(0);
	await expect(dialog.getByLabel("Credentials File Content")).toHaveCount(0);
	const domains = dialog.getByLabel("Domain Names");
	await domains.fill("*.dns.example.com");
	await domains.press("Enter");
	await expect(dialog.getByRole("button", { name: "Remove *.dns.example.com" })).toBeVisible();

	await dialog.getByLabel("DNS Provider").click();
	await page.getByRole("combobox", { name: "Search" }).fill("cloudfl");
	await page.getByRole("option", { name: "Cloudflare" }).click();
	await expect(dialog.getByLabel("Credentials File Content")).toHaveValue(/dns_cloudflare_api_token/);
	await dialog.getByLabel("Credentials File Content").fill("dns_cloudflare_api_token=abc");
	await dialog.getByLabel("Propagation Seconds").fill("30");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect(sent).toEqual([
		{
			domain_names: ["*.dns.example.com"],
			provider: "letsencrypt",
			meta: {
				dns_challenge: true,
				reuse_key: false,
				dns_provider: "cloudflare",
				dns_provider_credentials: "dns_cloudflare_api_token=abc",
				propagation_seconds: 30,
			},
		},
	]);
});
