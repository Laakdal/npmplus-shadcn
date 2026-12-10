import {
	createAccessList,
	createProxyHost,
	createUser,
	deleteAllAccessLists,
	deleteAllProxyHosts,
	deleteUser,
	expect,
	listProxyHosts,
	test,
} from "./fixtures";
import { choose, fillDestination, openEdit, openNew, option, proxyHostDialog, save } from "./proxy-host-dialog";

test.beforeEach(async ({ api }) => {
	await deleteAllProxyHosts(api);
	await deleteAllAccessLists(api);
});

test("adds a host, keeping a domain typed without Enter", async ({ page, api }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("new.example.com");
	await fillDestination(dialog);
	await save(dialog);
	await expect(page.getByText("Proxy Host has been saved")).toBeVisible();
	await expect(dialog).toBeHidden();
	const [host] = await listProxyHosts(api);
	expect(host).toMatchObject({
		domain_names: ["new.example.com"],
		forward_scheme: "http",
		forward_host: "10.0.0.9",
		forward_port: 8080,
		allow_websocket_upgrade: true,
		http2_support: true,
		caching_enabled: false,
		block_exploits: false,
	});
});

test("domains are added by Enter, comma, space and paste", async ({ page, api }) => {
	const dialog = await openNew(page);
	const domains = dialog.getByLabel("Domain Names");
	await domains.pressSequentially("a.example.com,b.example.com c.example.com");
	await domains.press("Enter");
	await domains.fill("d.example.com, a.example.com, *.example.com");
	await fillDestination(dialog);
	await dialog.getByRole("button", { name: "Remove b.example.com" }).click();
	await save(dialog);
	await expect(page.getByText("Proxy Host has been saved")).toBeVisible();
	const [host] = await listProxyHosts(api);
	expect([...host.domain_names].sort()).toEqual(["*.example.com", "a.example.com", "c.example.com", "d.example.com"]);
});

test("a domain with a port is refused, not dropped", async ({ page, api }) => {
	const dialog = await openNew(page);
	const domains = dialog.getByLabel("Domain Names");
	await domains.pressSequentially("a.example.com b.example.com:8080");
	await fillDestination(dialog);
	await save(dialog);
	await expect(dialog).toContainText("Invalid domain: b.example.com:8080");
	await expect(domains).toHaveValue("b.example.com:8080");
	expect(await listProxyHosts(api)).toHaveLength(0);
});

test("an invalid domain before a valid one is refused, not dropped", async ({ page, api }) => {
	await createProxyHost(api);
	const [before] = await listProxyHosts(api);
	await page.goto("/nginx/proxy");
	const dialog = await openEdit(page);
	const domains = dialog.getByLabel("Domain Names");
	await domains.fill("x.example.com:8080 y.example.com");
	await save(dialog);
	await expect(dialog).toContainText("Invalid domain: x.example.com:8080");
	await expect(domains).toHaveValue("x.example.com:8080 y.example.com");
	expect((await listProxyHosts(api))[0].modified_on).toBe(before.modified_on);
});

test("a domain still being typed is saved when the form is sent from the keyboard", async ({ page, api }) => {
	await createProxyHost(api);
	await page.goto("/nginx/proxy");
	const dialog = await openEdit(page);
	const domains = dialog.getByLabel("Domain Names");
	await domains.fill("new.example.com");
	await domains.evaluate((input) => input.closest("form")?.requestSubmit());
	await expect(dialog).toBeHidden();
	expect((await listProxyHosts(api))[0].domain_names).toEqual(["app.example.com", "new.example.com"]);
});

test("leaving the domain box after the first domain shows no error", async ({ page }) => {
	const dialog = await openNew(page);
	const domains = dialog.getByLabel("Domain Names");
	await domains.fill("new.example.com");
	await domains.press("Tab");
	await expect(dialog.getByRole("button", { name: "Remove new.example.com" })).toBeVisible();
	await page.waitForTimeout(300);
	await expect(dialog.getByText("This is required")).toHaveCount(0);
	await expect(domains).toHaveAttribute("aria-invalid", "false");
});

test("duplicate domain keeps the popup, the input and the reason", async ({ page, api }) => {
	await createProxyHost(api);
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("app.example.com");
	await fillDestination(dialog);
	await save(dialog);
	await expect(dialog.getByRole("alert")).toContainText("app.example.com is already in use");
	await expect(dialog.getByLabel("Forward Hostname / IP / Path")).toHaveValue("10.0.0.9");
	await expect(dialog.getByRole("button", { name: "Save" })).toBeEnabled();
});

test("Escape closes an open dropdown before the popup", async ({ page }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Scheme").click();
	await expect(page.getByRole("listbox")).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("listbox")).toBeHidden();
	await expect(dialog).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
});

test("edit shows saved values when reopened", async ({ page, api }) => {
	await createProxyHost(api);
	await page.goto("/nginx/proxy");
	const dialog = await openEdit(page);
	await expect(dialog.getByLabel("Forward Port")).toHaveValue("5678");
	await dialog.getByLabel("Forward Port").fill("9999");
	await save(dialog);
	await expect(dialog).toBeHidden();
	await openEdit(page);
	await expect(dialog.getByLabel("Forward Port")).toHaveValue("9999");
	expect((await listProxyHosts(api))[0].forward_port).toBe(9999);
});

test("clone creates a second host", async ({ page, api }) => {
	const original = await createProxyHost(api, { npmplus_noindex: true });
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "More actions" }).click();
	await page.getByRole("menuitem", { name: "Clone" }).click();
	const dialog = proxyHostDialog(page);
	await expect(dialog.getByRole("heading", { name: "Add Proxy Host" })).toBeVisible();
	await dialog.getByRole("button", { name: "Remove app.example.com" }).click();
	await dialog.getByLabel("Domain Names").fill("copy.example.com");
	await save(dialog);
	await expect(page.getByText("Proxy Host has been saved")).toBeVisible();
	const hosts = await listProxyHosts(api);
	expect(hosts).toHaveLength(2);
	expect(hosts.find(({ id }) => id === original.id)).toMatchObject({ domain_names: ["app.example.com"] });
	expect(hosts.find(({ id }) => id !== original.id)).toMatchObject({
		domain_names: ["copy.example.com"],
		forward_host: "10.0.0.5",
		forward_port: 5678,
		npmplus_noindex: true,
	});
});

test("discarding changes asks first", async ({ page }) => {
	const dialog = await openNew(page);
	const warning = page.getByRole("alertdialog");
	const domains = dialog.getByLabel("Domain Names");
	await domains.pressSequentially("one.example.com two.exa");
	const waysToClose = [
		() => domains.press("Escape"),
		() => dialog.getByRole("button", { name: "Close" }).click(),
		() => dialog.getByRole("button", { name: "Cancel" }).click(),
	];
	for (const close of waysToClose) {
		await close();
		await expect(warning).toBeVisible();
		await warning.getByRole("button", { name: "Keep editing" }).click();
		await expect(warning).toBeHidden();
		await expect(dialog).toContainText("one.example.com");
	}

	await page.keyboard.press("Escape");
	await expect(warning).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(warning).toBeHidden();
	await expect(dialog).toBeVisible();

	await dialog.getByRole("button", { name: "Cancel" }).click();
	await warning.getByRole("button", { name: "Discard" }).click();
	await expect(dialog).toBeHidden();

	await page.getByRole("button", { name: "Add Proxy Host" }).click();
	await expect(dialog).not.toContainText("one.example.com");
	await dialog.getByRole("button", { name: "Cancel" }).click();
	await expect(dialog).toBeHidden();
});

test("an unfinished domain counts as a change", async ({ page }) => {
	const dialog = await openNew(page);
	const domains = dialog.getByLabel("Domain Names");
	await domains.fill("unfinished.example.com");
	await domains.press("Escape");
	await expect(page.getByRole("alertdialog")).toBeVisible();
});

test("More options starts closed or open", async ({ page, api }) => {
	const dialog = await openNew(page);
	const more = dialog.getByRole("button", { name: "More options" });
	await expect(more).toHaveAttribute("aria-expanded", "false");
	await expect(option(dialog, "Send noindex header")).toBeHidden();

	await createProxyHost(api);
	await page.goto("/nginx/proxy");
	await openEdit(page);
	await expect(more).toHaveAttribute("aria-expanded", "false");

	await deleteAllProxyHosts(api);
	await createProxyHost(api, { npmplus_noindex: true });
	await page.goto("/nginx/proxy");
	await openEdit(page);
	await expect(more).toHaveAttribute("aria-expanded", "true");
	await expect(option(dialog, "Send noindex header")).toBeChecked();
});

test("option rules", async ({ page }) => {
	const dialog = await openNew(page);
	await dialog.getByRole("button", { name: "More options" }).click();
	const request = option(dialog, "Disable Request Buffering");
	const response = option(dialog, "Disable Response Buffering");
	const appsec = option(dialog, "Disable Crowdsec Appsec");
	const listing = option(dialog, "Enable fancyindex");

	await request.click();
	await expect(appsec).toBeChecked();
	await appsec.click();
	await expect(request).not.toBeChecked();

	await expect(listing).toBeDisabled();
	await response.click();
	await choose(page, dialog.getByLabel("Scheme"), "path:");
	await expect(request).toBeDisabled();
	await expect(response).toBeDisabled();
	await expect(response).not.toBeChecked();
	await expect(listing).toBeEnabled();
});

test("hidden switches stay hidden", async ({ page }) => {
	const dialog = await openNew(page);
	await dialog.getByRole("button", { name: "More options" }).click();
	await expect(option(dialog, "Send noindex header")).toBeVisible();
	for (const name of ["Cache Assets", "Block Common Exploits", "Websockets Support"]) {
		await expect(dialog.getByText(name)).toHaveCount(0);
	}
});

test("custom access list", async ({ page, api }) => {
	const first = await createAccessList(api, "Friends");
	const second = await createAccessList(api, "Family");
	await createProxyHost(api);
	await page.goto("/nginx/proxy");
	const dialog = await openEdit(page);
	await choose(page, dialog.getByLabel("Access", { exact: true }), /^Custom/);
	await dialog.getByRole("button", { name: "Add" }).click();
	await choose(page, dialog.getByLabel("Access List 1", { exact: true }), /^Family/);
	await dialog.getByRole("button", { name: "Add" }).click();
	await choose(page, dialog.getByLabel("Access List 2", { exact: true }), /^Friends/);
	await dialog.getByRole("button", { name: "Move up" }).click();
	await save(dialog);
	await expect(dialog).toBeHidden();
	const [host] = await listProxyHosts(api);
	expect(host).toMatchObject({
		npmplus_access_list_type: "custom",
		npmplus_access_list_ids: [first.id, second.id],
	});
});

test("missing domain marks the field and tab", async ({ page, api }) => {
	const dialog = await openNew(page);
	await fillDestination(dialog);
	await save(dialog);
	await expect(dialog.getByRole("alert")).toHaveText("This is required");
	await expect(dialog.getByLabel("Domain Names")).toHaveAttribute("aria-invalid", "true");
	await expect(dialog.getByRole("tab", { name: "Details" })).toContainText("Has errors");
	expect(await listProxyHosts(api)).toHaveLength(0);
});

test("a wrong port is refused", async ({ page, api }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Domain Names").fill("new.example.com");
	const port = dialog.getByLabel("Forward Port");
	for (const value of ["80a", "0", "65536"]) {
		await port.fill(value);
		await save(dialog);
		await expect(dialog.getByRole("alert")).toHaveText("Enter a number from 1 to 65535");
	}
	expect(await listProxyHosts(api)).toHaveLength(0);
});

test("view-only users can't save", async ({ api, signInAs }) => {
	await createProxyHost(api);
	const user = await createUser(api, { proxy_hosts: "view" });
	const page = await (await signInAs(user)).newPage();
	await page.goto("/nginx/proxy");
	const dialog = await openEdit(page);
	await expect(dialog.getByLabel("Forward Port")).toHaveValue("5678");
	await expect(dialog.getByRole("button", { name: "Cancel" })).toBeVisible();
	await expect(dialog.getByRole("button", { name: "Save" })).toHaveCount(0);
	await deleteUser(api, user.id);
});

test("config boxes stay closed until they are used", async ({ page, api }) => {
	const boxes = [
		["Details", "Location Configuration"],
		["Custom Locations", "Custom Nginx Configuration"],
	];
	const config = "proxy_read_timeout 60s;";
	const location = {
		path: "/api",
		forward_scheme: "http",
		forward_host: "10.0.0.6",
		forward_port: 3000,
		npmplus_access_list_ids: [],
		npmplus_access_list_type: "global",
		npmplus_noindex: true,
	};
	await createProxyHost(api, { npmplus_noindex: true, locations: [location] });
	await page.goto("/nginx/proxy");
	let dialog = await openEdit(page);
	for (const [tab, name] of boxes) {
		await dialog.getByRole("tab", { name: tab }).click();
		const panel = dialog.getByRole("tabpanel", { name: tab });
		await expect(panel.getByRole("button", { name: "More options" })).toHaveAttribute("aria-expanded", "true");
		await expect(panel.getByRole("textbox", { name })).toBeHidden();
		await panel.getByRole("button", { name }).click();
		await panel.getByRole("textbox", { name }).fill(config);
		await panel.getByRole("button", { name }).click();
		await expect(panel.getByRole("textbox", { name })).toBeHidden();
	}
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await listProxyHosts(api))[0]).toMatchObject({
		npmplus_location_config: config,
		locations: [{ advanced_config: config }],
	});

	await page.goto("/nginx/proxy");
	dialog = await openEdit(page);
	for (const [tab, name] of boxes) {
		await dialog.getByRole("tab", { name: tab }).click();
		await expect(dialog.getByRole("tabpanel", { name: tab }).getByRole("textbox", { name })).toHaveValue(config);
	}
});

test("fields are as tall as Cloudflare's", async ({ page }) => {
	const dialog = await openNew(page);
	const fields = [
		dialog.getByLabel("Domain Names").locator(".."),
		dialog.getByLabel("Scheme"),
		dialog.getByLabel("Forward Hostname / IP / Path"),
		dialog.getByLabel("Forward Port"),
		dialog.getByLabel("Access", { exact: true }),
	];
	for (const field of fields) expect((await field.boundingBox())?.height).toBe(38);
	await dialog.getByRole("tab", { name: "TLS" }).click();
	expect((await dialog.getByLabel("TLS Certificate", { exact: true }).boundingBox())?.height).toBe(38);
});

test("the popup scrolls with a thin scrollbar of its own", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 600 });
	const dialog = await openNew(page);
	await dialog.getByRole("button", { name: "More options" }).click();
	const panel = dialog.getByRole("tabpanel", { name: "Details" });
	const scroller = panel.locator("[data-slot=scroll-area-viewport]");
	const native = await scroller.evaluate((element: HTMLElement) => ({
		gutter: element.offsetWidth - element.clientWidth,
		scrolls: element.scrollHeight > element.clientHeight,
	}));
	expect(native).toEqual({ gutter: 0, scrolls: true });
	await expect(panel.locator("[data-slot=scroll-area-thumb]")).toBeVisible();
	await scroller.hover();
	await page.mouse.wheel(0, 2000);
	await expect(dialog.getByRole("button", { name: "Location Configuration" })).toBeInViewport();
});

test("header and buttons stay put", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 600 });
	const dialog = await openNew(page);
	await dialog.getByRole("button", { name: "More options" }).click();
	const last = dialog.getByRole("button", { name: "Location Configuration" });
	await last.scrollIntoViewIfNeeded();
	await expect(last).toBeInViewport();
	await expect(dialog.getByLabel("Domain Names")).not.toBeInViewport();
	await expect(dialog.getByRole("tab", { name: "Details" })).toBeInViewport({ ratio: 1 });
	await expect(dialog.getByRole("button", { name: "Save" })).toBeInViewport({ ratio: 1 });
});

test("phone popup fills the screen", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const dialog = await openNew(page);
	await expect.poll(() => dialog.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
	await dialog.getByRole("button", { name: "More options" }).click();
	expect(await dialog.evaluate((element) => element.scrollWidth)).toBe(390);
});
