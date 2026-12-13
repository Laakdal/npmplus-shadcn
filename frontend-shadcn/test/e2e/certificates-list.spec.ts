import type { Locator, Page } from "@playwright/test";
import {
	catchLetsEncrypt,
	dnsCertificate,
	expiredCertificate,
	httpCertificate,
	listAlso,
} from "./certificate-test-helpers";
import {
	createCustomCertificate,
	createMtlsCertificate,
	createProxyHost,
	createUser,
	deleteAllCertificates,
	deleteAllProxyHosts,
	deleteUser,
	expect,
	test,
} from "./fixtures";

test.beforeEach(async ({ api }) => {
	await deleteAllProxyHosts(api);
	await deleteAllCertificates(api);
});
test.afterAll(async ({ api }) => {
	await deleteAllProxyHosts(api);
	await deleteAllCertificates(api);
});

const row = (page: Page, id: number) =>
	page.getByRole("row").filter({ has: page.getByRole("cell", { name: String(id), exact: true }) });

const menuOf = async (page: Page, target: Locator) => {
	await target.getByRole("button", { name: "More actions" }).click();
	return page.getByRole("menuitem");
};

test("shows ID, name, provider, status, expiry and date", async ({ page, api }) => {
	const custom = await createCustomCertificate(api, "Office");
	const mtls = await createMtlsCertificate(api, "Clients");
	await page.goto("/certificates");
	await expect(page.getByRole("heading", { name: "Certificates" })).toBeVisible();
	await expect(page.getByText("You have 2 certificates")).toBeVisible();
	await expect(page.getByRole("columnheader")).toHaveText([
		"",
		"ID",
		"Name",
		"Provider",
		"Status",
		"Expires",
		"Created",
		"Actions",
	]);
	await expect(row(page, custom.id).getByRole("cell")).toContainText([
		"",
		String(custom.id),
		"*.example.com",
		"Custom Certificate",
		"Not Used",
	]);
	await expect(row(page, mtls.id).getByRole("cell")).toContainText(["", String(mtls.id), "*.example.com", "mTLS"]);
});

test("a certificate in use counts and lists its hosts, and its greyed menu says why it can't be deleted", async ({
	page,
	api,
}) => {
	const used = await createCustomCertificate(api, "Used");
	const spare = await createCustomCertificate(api, "Spare");
	await createProxyHost(api, { domain_names: ["app.example.com"], certificate_id: used.id });
	await createProxyHost(api, { domain_names: ["web.example.com"], certificate_id: used.id });
	await page.goto("/certificates");
	const status = row(page, used.id).getByText(/In Use\s*\(2\)/);
	await expect(status).toBeVisible();
	await row(page, used.id).locator("[data-slot=tooltip-trigger]").first().focus();
	const tooltip = page.locator("[data-slot=tooltip-content]");
	await expect(tooltip).toContainText("Proxy Hosts");
	await expect(tooltip).toContainText("app.example.com");
	await expect(tooltip).toContainText("web.example.com");

	await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
	await expect(tooltip).toHaveCount(0);
	const locked = row(page, used.id).getByRole("button", { name: "More actions" });
	await expect(locked).toHaveAttribute("aria-disabled", "true");
	await locked.focus();
	await expect(tooltip).toHaveText(
		"Can't be deleted while in use. Give the hosts that use it another certificate first.",
	);
	await page.keyboard.press("Enter");
	await expect(page.getByRole("menu")).toHaveCount(0);
	const lockedBox = await locked.boundingBox();
	const spareMenu = await row(page, spare.id).getByRole("button", { name: "More actions" }).boundingBox();
	expect(lockedBox?.x).toBe(spareMenu?.x);
	const usedEdit = await row(page, used.id).getByRole("button", { name: "Edit" }).boundingBox();
	const spareEdit = await row(page, spare.id).getByRole("button", { name: "Edit" }).boundingBox();
	expect(usedEdit?.x).toBe(spareEdit?.x);

	await page.getByRole("checkbox", { name: "Select all 2 certificates" }).check();
	await expect(page.getByRole("button", { name: "Delete 1" })).toBeVisible();
});

test("an mTLS certificate named by a host's client check counts as in use", async ({ page, api }) => {
	const mtls = await createMtlsCertificate(api, "Clients");
	const server = await createCustomCertificate(api, "Server");
	await createProxyHost(api, {
		certificate_id: server.id,
		ssl_forced: true,
		meta: { npmplus_mtls_certificate_id: mtls.id },
	});
	await page.goto("/certificates");
	await expect(row(page, mtls.id)).toContainText(/In Use\s*\(1\)/);
	const locked = row(page, mtls.id).getByRole("button", { name: "More actions" });
	await expect(locked).toHaveAttribute("aria-disabled", "true");
	await locked.hover();
	await expect(page.locator("[data-slot=tooltip-content]")).toHaveText(
		"Can't be deleted while in use. Give the hosts that use it another certificate first.",
	);
	await locked.click({ force: true });
	await expect(page.getByRole("menu")).toHaveCount(0);
});

test("Let's Encrypt rows: HTTP can be tested, renewed, downloaded and deleted; DNS can't be tested; neither edited", async ({
	page,
}) => {
	await listAlso(page, [httpCertificate, dnsCertificate]);
	await catchLetsEncrypt(page);
	await page.goto("/certificates");
	const http = row(page, httpCertificate.id);
	const dns = row(page, dnsCertificate.id);
	await expect(http).toContainText("Certbot");
	await expect(dns).toContainText("Certbot – cloudflare");
	for (const target of [http, dns]) await expect(target.getByRole("button", { name: "Edit" })).toHaveCount(0);

	await expect(await menuOf(page, http)).toHaveText(["Test", "Renew", "Download", "Delete"]);
	await page.getByRole("menuitem", { name: "Test" }).click();
	const test = page.getByRole("dialog", { name: "Test" });
	await expect(test).toContainText("web.example.com");
	await expect(test).toContainText("Your server is reachable and creating certificates should be possible.");
	await page.keyboard.press("Escape");

	await expect(await menuOf(page, dns)).toHaveText(["Renew", "Download", "Delete"]);
});

test("a view-only user can test an HTTP certificate and has no other actions", async ({ api, signInAs }) => {
	const custom = await createCustomCertificate(api, "Viewer cert");
	const user = await createUser(api, { certificates: "view" });
	try {
		const page = await (await signInAs(user)).newPage();
		await listAlso(page, [httpCertificate, dnsCertificate]);
		await catchLetsEncrypt(page);
		await page.goto("/certificates");
		await expect(page.getByRole("button", { name: "Add Certificate" })).toBeHidden();
		await expect(page.getByRole("checkbox")).toHaveCount(0);
		await expect(row(page, custom.id).getByRole("button")).toHaveCount(0);
		await expect(row(page, dnsCertificate.id).getByRole("button")).toHaveCount(0);

		await expect(await menuOf(page, row(page, httpCertificate.id))).toHaveText(["Test"]);
		await page.getByRole("menuitem", { name: "Test" }).click();
		await expect(page.getByRole("dialog", { name: "Test" })).toContainText("web.example.com");
	} finally {
		await deleteUser(api, user.id);
	}
});

test("a custom certificate not in use has Edit and a menu that deletes it", async ({ page, api }) => {
	const custom = await createCustomCertificate(api, "Office");
	await page.goto("/certificates");
	await expect(row(page, custom.id).getByRole("button", { name: "Edit" })).toBeVisible();
	await expect(await menuOf(page, row(page, custom.id))).toHaveText(["Delete"]);
	await page.getByRole("menuitem", { name: "Delete" }).click();
	const confirm = page.getByRole("alertdialog");
	await expect(confirm).toContainText("*.example.com");
	await expect(confirm).toContainText("Custom Certificate");
	await confirm.getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("There are no Certificates")).toBeVisible();
	expect(await (await api.get("/api/nginx/certificates")).json()).toEqual([]);
});

test("a certificate past its expiry shows the date in red", async ({ page }) => {
	await listAlso(page, [expiredCertificate, httpCertificate]);
	await page.goto("/certificates");
	await expect(row(page, expiredCertificate.id).getByText(/2020/)).toHaveClass(/text-destructive/);
	await expect(row(page, httpCertificate.id).getByText(/2027/)).not.toHaveClass(/text-destructive/);
});

test("search matches the name and domains", async ({ page, api }) => {
	const office = await createCustomCertificate(api, "Office");
	await listAlso(page, [httpCertificate, dnsCertificate]);
	await page.goto("/certificates");
	const search = page.getByPlaceholder("Search");
	await search.fill("OFFICE");
	await expect(row(page, office.id)).toBeVisible();
	await expect(row(page, httpCertificate.id)).toHaveCount(0);
	await search.fill("www.web");
	await expect(row(page, httpCertificate.id)).toBeVisible();
	await expect(row(page, office.id)).toHaveCount(0);
	await expect(row(page, dnsCertificate.id)).toHaveCount(0);
});

test("display options hide columns, remembered under the list's own key", async ({ page, api }) => {
	await createCustomCertificate(api, "Office");
	await page.goto("/certificates");
	await page.getByRole("button", { name: "Display options" }).click();
	await page.getByRole("menuitemcheckbox", { name: "Provider" }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("columnheader", { name: "Provider" })).toHaveCount(0);
	expect(await page.evaluate(() => localStorage.getItem("npmplus-columns-certificates"))).toContain("provider");
});

test("on a phone each certificate is a card without tick boxes", async ({ page, api }) => {
	await createCustomCertificate(api, "Office");
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/certificates");
	const card = page.getByRole("listitem").filter({ hasText: "Custom Certificate" });
	await expect(card).toContainText("*.example.com");
	await expect(card).toContainText("Not Used");
	await expect(page.getByRole("checkbox")).toHaveCount(0);
});
