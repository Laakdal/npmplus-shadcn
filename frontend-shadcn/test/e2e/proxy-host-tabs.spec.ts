import type { Locator, Page } from "@playwright/test";
import {
	createCustomCertificate,
	createProxyHost,
	deleteAllCertificates,
	deleteAllProxyHosts,
	expect,
	listProxyHosts,
	test,
} from "./fixtures";
import { cardHeader, choose, fillDestination, openCard, openEdit, openNew, option, save } from "./proxy-host-dialog";

test.beforeEach(async ({ api }) => {
	await deleteAllProxyHosts(api);
	await deleteAllCertificates(api);
});

const location = (dialog: Locator, number: number) =>
	dialog.getByRole("group", { name: `Location ${number}`, exact: true });

async function editCard(page: Page, tab: string) {
	await page.goto("/nginx/proxy");
	const dialog = await openEdit(page);
	await openCard(dialog, tab);
	return dialog;
}

async function addLocation(dialog: Locator, number: number, path: string, host: string, port: string) {
	await dialog.getByRole("button", { name: "Add Location" }).click();
	await location(dialog, number).getByLabel("Path", { exact: true }).fill(path);
	await fillDestination(location(dialog, number), host, port);
}

const savedLocation = (path: string, overrides = {}) => ({
	path,
	forward_scheme: "http",
	forward_host: "10.0.0.6",
	forward_port: 80,
	npmplus_access_list_ids: [],
	npmplus_access_list_type: "global",
	npmplus_disable_uri_sanitisation: false,
	...overrides,
});

test("blank location path blocks saving", async ({ page, api }) => {
	await createProxyHost(api);
	const [before] = await listProxyHosts(api);
	const dialog = await editCard(page, "Custom Locations");
	await dialog.getByRole("button", { name: "Add Location" }).click();
	const header = cardHeader(dialog, /^Custom Locations/);
	await header.click();
	await expect(header).toHaveAttribute("aria-expanded", "false");
	await save(dialog);
	await expect(header).toHaveAttribute("aria-expanded", "true");
	await expect(location(dialog, 1).getByText("This is required").first()).toBeVisible();
	await expect(header).toContainText("Has errors");
	const [after] = await listProxyHosts(api);
	expect(after.modified_on).toBe(before.modified_on);
});

test("adds, edits, disables and removes locations", async ({ page, api }) => {
	await createProxyHost(api);
	const dialog = await editCard(page, "Custom Locations");
	await addLocation(dialog, 1, "/api", "10.0.0.6", "3000");
	await choose(page, location(dialog, 1).getByLabel("Match"), "^~");
	await addLocation(dialog, 2, "/files", "10.0.0.7", "80");
	await save(dialog);
	await expect(dialog).toBeHidden();
	const [{ locations }] = await listProxyHosts(api);
	expect(locations).toMatchObject([
		{ path: "/api", location_type: "^~ ", forward_host: "10.0.0.6", forward_port: 3000, npmplus_enabled: true },
		{ path: "/files", location_type: "", forward_host: "10.0.0.7", forward_port: 80, npmplus_enabled: true },
	]);

	await openEdit(page);
	await openCard(dialog, "Custom Locations");
	await option(location(dialog, 1), "Enabled").click();
	await location(dialog, 2).getByRole("button", { name: "Remove Location 2" }).click();
	await save(dialog);
	await expect(dialog).toBeHidden();
	const [host] = await listProxyHosts(api);
	expect(host.locations).toMatchObject([{ path: "/api", npmplus_enabled: false }]);
});

test("removing a location keeps its neighbour's access setting", async ({ page, api }) => {
	await createProxyHost(api, {
		locations: [savedLocation("/one"), savedLocation("/two", { npmplus_access_list_type: "public" })],
	});
	const dialog = await editCard(page, "Custom Locations");
	await expect(location(dialog, 1).getByRole("button", { name: "More options" })).toHaveAttribute(
		"aria-expanded",
		"false",
	);
	await location(dialog, 1).getByRole("button", { name: "Remove Location 1" }).click();
	await expect(location(dialog, 2)).toHaveCount(0);
	await expect(location(dialog, 1).getByLabel("Path", { exact: true })).toHaveValue("/two");
	await expect(location(dialog, 1).getByLabel("Access", { exact: true })).toContainText("Publicly Accessible");
	await save(dialog);
	await expect(dialog).toBeHidden();
	const [host] = await listProxyHosts(api);
	expect(host.locations).toMatchObject([{ path: "/two", npmplus_access_list_type: "public" }]);
});

test("a location without newer options still opens and saves", async ({ page, api }) => {
	const { npmplus_disable_uri_sanitisation: _, ...old } = savedLocation("/old");
	await createProxyHost(api, { locations: [old] });
	const [before] = await listProxyHosts(api);
	expect(before.locations[0]).not.toHaveProperty("npmplus_enabled");
	const dialog = await editCard(page, "Custom Locations");
	const card = location(dialog, 1);
	await expect(option(card, "Enabled")).toBeChecked();
	await card.getByLabel("Forward Port").fill("81");
	await save(dialog);
	await expect(dialog).toBeHidden();
	const [host] = await listProxyHosts(api);
	// Without a saved value, nginx treats this option as on.
	expect(host.locations).toEqual([
		{ ...before.locations[0], forward_port: 81, npmplus_disable_uri_sanitisation: true },
	]);
});

test("location options follow the same rules", async ({ page, api }) => {
	await createProxyHost(api, { locations: [savedLocation("/api"), savedLocation("/other")] });
	const dialog = await editCard(page, "Custom Locations");
	const card = location(dialog, 2);
	await card.getByRole("button", { name: "More options" }).click();
	await option(card, "Disable Request Buffering").click();
	await expect(option(card, "Disable Crowdsec Appsec")).toBeChecked();
	await save(dialog);
	await expect(dialog).toBeHidden();
	const [{ locations }] = await listProxyHosts(api);
	expect(locations[1]).toMatchObject({ npmplus_proxy_request_buffering: true, npmplus_crowdsec_appsec: true });
	expect(locations[0].npmplus_proxy_request_buffering).toBeFalsy();
});

test("an older location without auth request shows no upstream box", async ({ page, api }) => {
	await createProxyHost(api, { locations: [savedLocation("/old", { npmplus_noindex: true })] });
	const dialog = await editCard(page, "Custom Locations");
	const card = location(dialog, 1);
	await expect(card.getByRole("button", { name: "More options" })).toHaveAttribute("aria-expanded", "true");
	await expect(card.getByLabel("Auth Request", { exact: true })).toContainText("none");
	await expect(card.getByLabel("Auth Request Upstream")).toHaveCount(0);
});

test("TLS options need a certificate", async ({ page, api }) => {
	const certificate = await createCustomCertificate(api, "Test certificate");
	await createProxyHost(api);
	const dialog = await editCard(page, "TLS");
	const force = option(dialog, "Force HTTPS");
	const hsts = option(dialog, "HSTS Enabled");
	await expect(force).toBeDisabled();
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /Test certificate/);
	await expect(hsts).toBeDisabled();
	await force.click();
	await hsts.click();
	await force.click();
	await expect(hsts).not.toBeChecked();
	await force.click();
	await hsts.click();
	await save(dialog);
	await expect(dialog).toBeHidden();
	const [host] = await listProxyHosts(api);
	expect(host).toMatchObject({ certificate_id: certificate.id, ssl_forced: true, hsts_enabled: true });

	await openEdit(page);
	await openCard(dialog, "TLS");
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /^None/);
	await expect(force).not.toBeChecked();
	await expect(hsts).not.toBeChecked();
});

async function requestCertificate(page: Page, dialog: Locator) {
	await openCard(dialog, "TLS");
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /Request a new Certificate/);
	await option(dialog, "Use DNS Challenge").click();
	await dialog.getByLabel("DNS Provider").click();
	await page.getByRole("combobox", { name: "Search" }).fill("cloudfl");
	await page.getByRole("option", { name: "Cloudflare" }).click();
	await expect(dialog.getByLabel("Credentials File Content")).toHaveValue(/dns_cloudflare_api_token/);
	await dialog.getByLabel("Credentials File Content").fill("dns_cloudflare_api_token=abc");
	await dialog.getByLabel("Propagation Seconds").fill("30");
}

test("requesting a new certificate sends the right request", async ({ page }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("new.example.com");
	await fillDestination(dialog);
	await requestCertificate(page, dialog);
	await page.route("**/api/nginx/proxy-hosts", (route) =>
		route.request().method() === "POST" ? route.fulfill({ status: 201, json: { id: 1 } }) : route.fallback(),
	);
	const request = page.waitForRequest((sent) => sent.method() === "POST" && sent.url().endsWith("/proxy-hosts"));
	await save(dialog);
	expect((await request).postDataJSON()).toMatchObject({
		domain_names: ["new.example.com"],
		certificate_id: "new",
		meta: {
			dns_challenge: true,
			dns_provider: "cloudflare",
			dns_provider_credentials: "dns_cloudflare_api_token=abc",
			propagation_seconds: 30,
		},
	});
	await expect(dialog).toBeHidden();
});

test("propagation seconds must be a whole number from 0 to 7200", async ({ page }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("new.example.com");
	await fillDestination(dialog);
	await requestCertificate(page, dialog);
	let sent = false;
	await page.route("**/api/nginx/proxy-hosts", (route) => {
		if (route.request().method() === "POST") sent = true;
		return route.fallback();
	});
	const seconds = dialog.getByLabel("Propagation Seconds");
	const message = dialog.getByText("Enter a whole number from 0 to 7200");
	for (const typed of ["-5", "1.5", "99999"]) {
		await seconds.fill("30");
		await expect(message).toBeHidden();
		await seconds.fill(typed);
		await save(dialog);
		await expect(seconds).toHaveValue(typed);
		await expect(message).toBeVisible();
	}
	await page.waitForLoadState("networkidle");
	await expect(dialog).toBeVisible();
	expect(sent).toBe(false);
});

test("failed certificate request shows the reason", async ({ page }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("new.example.com");
	await fillDestination(dialog);
	await requestCertificate(page, dialog);
	await page.route("**/api/nginx/proxy-hosts", (route) =>
		route.request().method() === "POST"
			? route.fulfill({
					status: 500,
					json: {
						error: { code: 500, message: "Certbot could not verify new.example.com" },
						debug: { stack: ["line one of the log", "line two of the log"] },
					},
				})
			: route.fallback(),
	);
	await save(dialog);
	await expect(dialog.getByRole("alert")).toContainText("Certbot could not verify new.example.com");
	await expect(dialog.getByRole("alert")).toContainText("line two of the log");
	await expect(dialog.getByLabel("Credentials File Content")).toHaveValue("dns_cloudflare_api_token=abc");
});

test("choosing another certificate forgets the DNS token", async ({ page, api }) => {
	await createCustomCertificate(api, "Test certificate");
	for (const certificate of [/^None/, /Test certificate/]) {
		await deleteAllProxyHosts(api);
		await createProxyHost(api, { meta: { directory: "Media" } });
		await page.goto("/nginx/proxy");
		const dialog = await openEdit(page);
		await requestCertificate(page, dialog);
		await option(dialog, "Reuse Key").click();
		await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), certificate);
		await save(dialog);
		await expect(dialog).toBeHidden();
		const [{ meta }] = await listProxyHosts(api);
		expect(meta.directory).toBe("Media");
		for (const key of [
			"reuse_key",
			"dns_challenge",
			"dns_provider",
			"dns_provider_credentials",
			"propagation_seconds",
		]) {
			expect(meta).not.toHaveProperty(key);
		}
	}
});

test("reopening a host doesn't request its certificate again", async ({ page, api }) => {
	const { id } = await createProxyHost(api);
	await page.goto("/nginx/proxy");
	const dialog = await openEdit(page);
	await openCard(dialog, "TLS");
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /Request a new Certificate/);
	await page.route(`**/api/nginx/proxy-hosts/${id}`, (route) =>
		route.request().method() === "PUT" ? route.fulfill({ status: 200, json: { id } }) : route.fallback(),
	);
	await save(dialog);
	await expect(dialog).toBeHidden();
	await openEdit(page);
	await openCard(dialog, "TLS");
	await expect(dialog.getByLabel("TLS Certificate", { exact: true })).toContainText("None");
});

test("the group is on Details under Access, and it and the custom nginx config are saved", async ({ page, api }) => {
	await createProxyHost(api);
	const dialog = await editCard(page, "Details");
	const group = dialog.getByLabel("Group");
	const access = await dialog.getByLabel("Access", { exact: true }).boundingBox();
	expect((await group.boundingBox())?.y).toBeGreaterThan(access?.y ?? 0);
	await group.fill("  Media ");
	await openCard(dialog, "Advanced");
	await expect(dialog.getByLabel("Group")).toBeHidden();
	await dialog.getByLabel("Custom Nginx Configuration").fill("client_max_body_size 1g;");
	await save(dialog);
	await expect(dialog).toBeHidden();
	await expect(page.getByRole("rowheader", { name: "Media" })).toBeVisible();
	const [host] = await listProxyHosts(api);
	expect(host.advanced_config).toBe("client_max_body_size 1g;");
	expect(host.meta.directory).toBe("Media");

	await openEdit(page);
	await dialog.getByLabel("Group").fill("");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await listProxyHosts(api))[0].meta).not.toHaveProperty("directory");
});

// NPMplus saves the host and takes it offline, in the original UI too.
test("invalid nginx config shows up", async ({ page, api }) => {
	await createProxyHost(api);
	const dialog = await editCard(page, "Advanced");
	await dialog.getByLabel("Custom Nginx Configuration").fill("not_a_directive;");
	await save(dialog);
	await expect(dialog).toBeHidden();
	const status = page.getByRole("row", { name: /app\.example\.com/ }).getByText("Offline");
	await expect(status).toBeVisible();
	await status.hover();
	await expect(page.getByText('unknown directive "not_a_directive"')).toBeVisible();
});

test("Tab leaves the nginx box", async ({ page }) => {
	const dialog = await openNew(page);
	await openCard(dialog, "Advanced");
	const code = dialog.getByRole("textbox", { name: "Custom Nginx Configuration" });
	await code.focus();
	await page.keyboard.press("Tab");
	await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
	await page.keyboard.press("Shift+Tab");
	await expect(code).toBeFocused();
	await expect(code).toHaveValue("");
});

test("a long certificate name stays inside the phone popup", async ({ page, api }) => {
	const names = Array.from({ length: 6 }, (_, index) => `service-${index}.example.com`).join(", ");
	await createCustomCertificate(api, names);
	await page.setViewportSize({ width: 390, height: 844 });
	const dialog = await openNew(page);
	await openCard(dialog, "TLS");
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /service-0/);
	const panel = dialog.locator("[data-slot=scroll-area-viewport]").filter({ visible: true });
	expect(await panel.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
});
