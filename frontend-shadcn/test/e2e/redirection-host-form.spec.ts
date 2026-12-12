import type { Page } from "@playwright/test";
import {
	createCustomCertificate,
	createRedirectionHost,
	deleteAllCertificates,
	deleteAllProxyHosts,
	deleteAllRedirectionHosts,
	expect,
	listRedirectionHosts,
	test,
} from "./fixtures";
import { choose, option, save } from "./proxy-host-dialog";

test.beforeEach(async ({ api }) => {
	await deleteAllRedirectionHosts(api);
	await deleteAllProxyHosts(api);
	await deleteAllCertificates(api);
});
test.afterAll(async ({ api }) => deleteAllRedirectionHosts(api));

const dialogOf = (page: Page) => page.getByRole("dialog", { name: /^(Add|Edit) Redirection Host$/ });

async function openNew(page: Page) {
	await page.goto("/nginx/redirection");
	await page.getByRole("button", { name: "Add Redirection Host" }).first().click();
	return dialogOf(page);
}

async function openEdit(page: Page) {
	await page.goto("/nginx/redirection");
	await page.getByRole("button", { name: "Edit" }).click();
	return dialogOf(page);
}

test("adds a host with the original's defaults: scheme auto shown as keep, and 301", async ({ page, api }) => {
	const dialog = await openNew(page);
	await expect(dialog.getByLabel("Scheme")).toContainText("keep");
	await expect(dialog.getByLabel("HTTP Code")).toContainText("301 Moved permanently");
	await expect(option(dialog, "Preserve Path")).not.toBeChecked();
	await dialog.getByLabel("Domain Names").fill("new.old.example.com");
	await dialog.getByLabel("Forward Domain").fill("target.example.com");
	await save(dialog);
	await expect(page.getByText("Redirection Host has been saved")).toBeVisible();
	await expect(dialog).toBeHidden();
	const [host] = await listRedirectionHosts(api);
	expect(host).toMatchObject({
		domain_names: ["new.old.example.com"],
		forward_domain_name: "target.example.com",
		forward_scheme: "auto",
		forward_http_code: 301,
		preserve_path: false,
		block_exploits: false,
		http2_support: true,
		certificate_id: 0,
		meta: { nginx_online: true },
	});
});

test("choosing keep while it already shows keep leaves auto, as in the original", async ({ page, api }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("new.old.example.com");
	await dialog.getByLabel("Forward Domain").fill("target.example.com");
	await choose(page, dialog.getByLabel("Scheme"), "keep");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await listRedirectionHosts(api))[0].forward_scheme).toBe("auto");
});

test("saves the scheme, code, path handling and group", async ({ page, api }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("new.old.example.com");
	await choose(page, dialog.getByLabel("Scheme"), "https");
	await dialog.getByLabel("Forward Domain").fill("target.example.com");
	await choose(page, dialog.getByLabel("HTTP Code"), "308 Permanent redirect");
	await option(dialog, "Preserve Path").click();
	await dialog.getByLabel("Group").fill("  Media ");
	await save(dialog);
	await expect(dialog).toBeHidden();
	await expect(page.getByRole("rowheader", { name: "Media" })).toBeVisible();
	const [host] = await listRedirectionHosts(api);
	expect(host).toMatchObject({
		forward_scheme: "https",
		forward_http_code: 308,
		preserve_path: true,
		meta: { directory: "Media" },
	});

	await openEdit(page);
	await choose(page, dialog.getByLabel("Scheme"), "keep");
	await dialog.getByLabel("Group").fill("");
	await save(dialog);
	await expect(dialog).toBeHidden();
	const [saved] = await listRedirectionHosts(api);
	expect(saved.forward_scheme).toBe("$scheme");
	expect(saved.meta).not.toHaveProperty("directory");
});

test("the forward domain is required, and its tab is marked", async ({ page, api }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("new.old.example.com");
	await dialog.getByRole("tab", { name: "Advanced" }).click();
	await save(dialog);
	await expect(dialog.getByRole("tab", { name: /Details/ })).toHaveAttribute("aria-selected", "true");
	await expect(dialog.getByText("This is required")).toBeVisible();
	await expect(dialog.getByRole("tab", { name: /Details/ })).toContainText("Has errors");
	expect(await listRedirectionHosts(api)).toHaveLength(0);
});

test("a refused new host keeps the popup, the input and the reason", async ({ page, api }) => {
	await createRedirectionHost(api);
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("app.old.example.com");
	await dialog.getByLabel("Forward Domain").fill("target.example.com");
	await save(dialog);
	await expect(dialog.getByRole("alert")).toContainText("app.old.example.com is already in use");
	await expect(dialog.getByLabel("Forward Domain")).toHaveValue("target.example.com");
	await expect(dialog.getByRole("button", { name: "Save" })).toBeEnabled();
});

test("edit shows what was saved", async ({ page, api }) => {
	await createRedirectionHost(api, { forward_http_code: 302, preserve_path: true, meta: { directory: "Media" } });
	const dialog = await openEdit(page);
	await expect(dialog.getByRole("button", { name: "Remove app.old.example.com" })).toBeVisible();
	await expect(dialog.getByLabel("Scheme")).toContainText("https");
	await expect(dialog.getByLabel("Forward Domain")).toHaveValue("new.example.com");
	await expect(dialog.getByLabel("HTTP Code")).toContainText("302 Moved temporarily");
	await expect(option(dialog, "Preserve Path")).toBeChecked();
	await expect(dialog.getByLabel("Group")).toHaveValue("Media");
});

test("TLS options need a certificate, as on proxy hosts", async ({ page, api }) => {
	const certificate = await createCustomCertificate(api, "Test certificate");
	await createRedirectionHost(api);
	const dialog = await openEdit(page);
	await dialog.getByRole("tab", { name: "TLS" }).click();
	const force = option(dialog, "Force HTTPS");
	await expect(force).toBeDisabled();
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /Test certificate/);
	await force.click();
	await option(dialog, "HSTS Enabled").click();
	await save(dialog);
	await expect(dialog).toBeHidden();
	const [host] = await listRedirectionHosts(api);
	expect(host).toMatchObject({ certificate_id: certificate.id, ssl_forced: true, hsts_enabled: true });
	await expect(page.getByRole("row", { name: /app\.old\.example\.com/ })).toContainText("Custom");
});

test("the Advanced tab is starred while it holds nginx config, which is saved", async ({ page, api }) => {
	await createRedirectionHost(api);
	const dialog = await openEdit(page);
	const advanced = dialog.getByRole("tab", { name: /Advanced/ });
	await expect(advanced).toHaveText("Advanced");
	await advanced.click();
	await dialog.getByLabel("Custom Nginx Configuration").fill("add_header X-Test 1;");
	await expect(advanced).toHaveText("Advanced *");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await listRedirectionHosts(api))[0].advanced_config).toBe("add_header X-Test 1;");
});
