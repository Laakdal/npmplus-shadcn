import type { Page } from "@playwright/test";
import {
	createCustomCertificate,
	createDeadHost,
	deleteAllCertificates,
	deleteAllDeadHosts,
	deleteAllProxyHosts,
	expect,
	listDeadHosts,
	test,
} from "./fixtures";
import { cardHeader, choose, openCard, option, save } from "./proxy-host-dialog";

test.beforeEach(async ({ api }) => {
	await deleteAllDeadHosts(api);
	await deleteAllProxyHosts(api);
	await deleteAllCertificates(api);
});
test.afterAll(async ({ api }) => deleteAllDeadHosts(api));

const dialogOf = (page: Page) => page.getByRole("dialog", { name: /^(Add|Edit) 404 Host$/ });

async function openNew(page: Page) {
	await page.goto("/nginx/404");
	await page.getByRole("button", { name: "Add 404 Host" }).first().click();
	return dialogOf(page);
}

async function openEdit(page: Page) {
	await page.goto("/nginx/404");
	await page.getByRole("button", { name: "Edit" }).click();
	return dialogOf(page);
}

test("adds a host with the original's defaults", async ({ page, api }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("new.gone.example.com");
	await save(dialog);
	await expect(page.getByText("404 Host has been saved")).toBeVisible();
	await expect(dialog).toBeHidden();
	const [host] = await listDeadHosts(api);
	expect(host).toMatchObject({
		domain_names: ["new.gone.example.com"],
		certificate_id: 0,
		ssl_forced: false,
		http2_support: true,
		npmplus_http3_support: false,
		hsts_enabled: false,
		hsts_subdomains: false,
		advanced_config: "",
		meta: { nginx_online: true },
	});
	await expect(page.getByRole("row", { name: /new\.gone\.example\.com/ })).toContainText("Online");
});

test("a domain is required", async ({ page, api }) => {
	const dialog = await openNew(page);
	await save(dialog);
	await expect(dialog.getByText("This is required")).toBeVisible();
	expect(await listDeadHosts(api)).toHaveLength(0);
});

test("accepts a wildcard domain, as the original does", async ({ page, api }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("*.gone.example.com");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await listDeadHosts(api))[0].domain_names).toEqual(["*.gone.example.com"]);
});

test("saves the group trimmed, and leaves it out once emptied", async ({ page, api }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("new.gone.example.com");
	await dialog.getByLabel("Group").fill("  Media ");
	await save(dialog);
	await expect(dialog).toBeHidden();
	await expect(page.getByRole("rowheader", { name: "Media" })).toBeVisible();
	expect((await listDeadHosts(api))[0].meta).toMatchObject({ directory: "Media" });

	await openEdit(page);
	await expect(dialog.getByLabel("Group")).toHaveValue("Media");
	await dialog.getByLabel("Group").fill("");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await listDeadHosts(api))[0].meta).not.toHaveProperty("directory");
});

test("the group field suggests groups other 404 hosts use", async ({ page, api }) => {
	await createDeadHost(api, { domain_names: ["a.gone.example.com"], meta: { directory: "Archive" } });
	const dialog = await openNew(page);
	await dialog.getByLabel("Group").click();
	await expect(page.getByRole("option")).toHaveText(["Archive"]);
	await page.getByRole("option", { name: "Archive" }).click();
	await expect(dialog.getByLabel("Group")).toHaveValue("Archive");
});

test("a refused new host keeps the popup, the input and the reason", async ({ page, api }) => {
	await createDeadHost(api);
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("app.gone.example.com");
	await dialog.getByLabel("Group").fill("Media");
	await save(dialog);
	await expect(dialog.getByRole("alert")).toContainText("app.gone.example.com is already in use");
	await expect(dialog.getByLabel("Group")).toHaveValue("Media");
	await expect(dialog.getByRole("button", { name: "Save" })).toBeEnabled();
});

test("TLS options need a certificate, as on proxy hosts, and the TLS card counts them", async ({ page, api }) => {
	const certificate = await createCustomCertificate(api, "Test certificate");
	await createDeadHost(api);
	const dialog = await openEdit(page);
	await expect(cardHeader(dialog, /^TLS/)).toContainText("Using defaults");
	await openCard(dialog, "TLS");
	const force = option(dialog, "Force HTTPS");
	await expect(force).toBeDisabled();
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /Test certificate/);
	await force.click();
	await option(dialog, "HSTS Enabled").click();
	await expect(cardHeader(dialog, /^TLS/)).toContainText("3 customized");
	await save(dialog);
	await expect(dialog).toBeHidden();
	const [host] = await listDeadHosts(api);
	expect(host).toMatchObject({ certificate_id: certificate.id, ssl_forced: true, hsts_enabled: true });
	await expect(page.getByRole("row", { name: /app\.gone\.example\.com/ })).toContainText("Custom");
});

test("the Advanced card says customized while it holds nginx config, which is saved with HTTP/2 left as it was", async ({
	page,
	api,
}) => {
	await createDeadHost(api, { http2_support: false });
	const dialog = await openEdit(page);
	const advanced = cardHeader(dialog, /^Advanced/);
	await expect(advanced).toContainText("Using defaults");
	await openCard(dialog, "Advanced");
	await dialog.getByLabel("Custom Nginx Configuration").fill("add_header X-Test 1;");
	await expect(advanced).toContainText("1 customized");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await listDeadHosts(api))[0]).toMatchObject({
		advanced_config: "add_header X-Test 1;",
		http2_support: false,
	});
});

test("reopening a host doesn't request its certificate again", async ({ page, api }) => {
	const { id } = await createDeadHost(api);
	const dialog = await openEdit(page);
	await openCard(dialog, "TLS");
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /Request a new Certificate/);
	await page.route(`**/api/nginx/dead-hosts/${id}`, (route) =>
		route.request().method() === "PUT" ? route.fulfill({ status: 200, json: { id } }) : route.fallback(),
	);
	await save(dialog);
	await expect(dialog).toBeHidden();
	await page.getByRole("button", { name: "Edit" }).click();
	await openCard(dialog, "TLS");
	await expect(dialog.getByLabel("TLS Certificate", { exact: true })).toContainText("None");
});
