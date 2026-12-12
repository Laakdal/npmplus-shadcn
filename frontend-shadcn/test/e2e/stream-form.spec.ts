import type { Page } from "@playwright/test";
import {
	createCustomCertificate,
	createMtlsCertificate,
	createStream,
	deleteAllCertificates,
	deleteAllProxyHosts,
	deleteAllStreams,
	expect,
	listStreams,
	test,
} from "./fixtures";
import { cardHeader, openCard, option, save } from "./proxy-host-dialog";

test.beforeEach(async ({ api }) => {
	await deleteAllStreams(api);
	await deleteAllProxyHosts(api);
	await deleteAllCertificates(api);
});
test.afterAll(async ({ api }) => deleteAllStreams(api));

const dialogOf = (page: Page) => page.getByRole("dialog", { name: /^(Add|Edit) Stream$/ });

async function openNew(page: Page) {
	await page.goto("/nginx/stream");
	await page.getByRole("button", { name: "Add Stream" }).first().click();
	const dialog = dialogOf(page);
	await dialog.getByLabel("Incoming Port").fill("9120");
	await dialog.getByLabel("Forward Host").fill("10.0.0.7");
	return dialog;
}

async function openEdit(page: Page) {
	await page.goto("/nginx/stream");
	await page.getByRole("button", { name: "Edit" }).click();
	return dialogOf(page);
}

test("adds a TCP stream with the original's defaults, sending no forwarding port as null", async ({ page, api }) => {
	const dialog = await openNew(page);
	await expect(option(dialog, "TCP")).toBeChecked();
	await expect(option(dialog, "UDP")).not.toBeChecked();
	await save(dialog);
	await expect(page.getByText("Stream has been saved")).toBeVisible();
	await expect(dialog).toBeHidden();
	const [stream] = await listStreams(api);
	expect(stream).toMatchObject({
		incoming_port: "9120",
		forwarding_host: "10.0.0.7",
		forwarding_port: null,
		tcp_forwarding: true,
		udp_forwarding: false,
		npmplus_proxy_protocol_forwarding: false,
		npmplus_proxy_tls: false,
		certificate_id: 0,
		npmplus_advanced_config: "",
		npmplus_description: "",
	});
});

test("incoming port and forward host are required", async ({ page, api }) => {
	await page.goto("/nginx/stream");
	await page.getByRole("button", { name: "Add Stream" }).first().click();
	const dialog = dialogOf(page);
	await save(dialog);
	await expect(dialog.getByText("This is required")).toHaveCount(2);
	expect(await listStreams(api)).toHaveLength(0);
});

test("saves a port range, forwarding port, description, protocols and group", async ({ page, api }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Incoming Port").fill("9130-9135");
	await dialog.getByLabel("Forward Port").fill("7000");
	await dialog.getByLabel("Description").fill("Game server");
	await option(dialog, "Proxy Protocol v1").click();
	await option(dialog, "TLS to upstream").click();
	await dialog.getByLabel("Group").fill("  Media ");
	await save(dialog);
	await expect(dialog).toBeHidden();
	await expect(page.getByRole("rowheader", { name: "Media" })).toBeVisible();
	expect((await listStreams(api))[0]).toMatchObject({
		incoming_port: "9130-9135",
		forwarding_port: "7000",
		npmplus_description: "Game server",
		npmplus_proxy_protocol_forwarding: true,
		npmplus_proxy_tls: true,
		meta: { directory: "Media" },
	});

	await openEdit(page);
	await expect(dialog.getByLabel("Description")).toHaveValue("Game server");
	await dialog.getByLabel("Group").fill("");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await listStreams(api))[0].meta).not.toHaveProperty("directory");
});

test("UDP on clears what needs TCP and greys out TLS; TCP off turns UDP on", async ({ page, api }) => {
	const certificate = await createCustomCertificate(api, "Test certificate");
	const mtls = await createMtlsCertificate(api, "Client CA");
	await createStream(api, {
		npmplus_proxy_protocol_forwarding: true,
		npmplus_proxy_tls: true,
		certificate_id: certificate.id,
		meta: { npmplus_mtls_certificate_id: mtls.id, npmplus_mtls_verify_client_optional: true },
	});
	const dialog = await openEdit(page);
	await expect(cardHeader(dialog, /^TLS/)).toContainText("3 customized");
	await option(dialog, "UDP").click();
	for (const name of ["Proxy Protocol v1", "TLS to upstream"]) {
		await expect(option(dialog, name)).not.toBeChecked();
		await expect(option(dialog, name)).toBeDisabled();
	}
	await expect(cardHeader(dialog, /^TLS/)).toContainText("Using defaults");
	await openCard(dialog, "TLS");
	await expect(dialog.getByLabel("TLS Certificate", { exact: true })).toBeDisabled();

	await option(dialog, "UDP").click();
	await expect(option(dialog, "TCP")).toBeChecked();
	await option(dialog, "TCP").click();
	await expect(option(dialog, "UDP")).toBeChecked();
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await listStreams(api))[0]).toMatchObject({
		tcp_forwarding: false,
		udp_forwarding: true,
		npmplus_proxy_protocol_forwarding: false,
		npmplus_proxy_tls: false,
		certificate_id: 0,
		meta: { npmplus_mtls_certificate_id: 0, npmplus_mtls_verify_client_optional: false },
	});
});

test("the TLS card offers no certificate request and no HTTP options", async ({ page, api }) => {
	const certificate = await createCustomCertificate(api, "Test certificate");
	await createStream(api);
	const dialog = await openEdit(page);
	await expect(cardHeader(dialog, /^TLS/)).toContainText("Certificate and mTLS");
	await openCard(dialog, "TLS");
	await expect(option(dialog, "Force HTTPS")).toHaveCount(0);
	await dialog.getByLabel("TLS Certificate", { exact: true }).click();
	await expect(page.getByRole("option", { name: /Request a new Certificate/ })).toHaveCount(0);
	await page.getByRole("option", { name: /Test certificate/ }).click();
	await expect(cardHeader(dialog, /^TLS/)).toContainText("1 customized");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await listStreams(api))[0].certificate_id).toBe(certificate.id);
	await expect(page.getByRole("row", { name: /10\.0\.0\.7/ })).toContainText("Custom");
});

test("the Advanced card says customized while it holds nginx config, which is saved", async ({ page, api }) => {
	await createStream(api);
	const dialog = await openEdit(page);
	const advanced = cardHeader(dialog, /^Advanced/);
	await expect(advanced).toContainText("Using defaults");
	await openCard(dialog, "Advanced");
	await dialog.getByLabel("Custom Nginx Configuration").fill("proxy_timeout 1m;");
	await expect(advanced).toContainText("1 customized");
	await save(dialog);
	await expect(dialog).toBeHidden();
	expect((await listStreams(api))[0].npmplus_advanced_config).toBe("proxy_timeout 1m;");
});

test("a refused new stream keeps the popup, the input and the reason", async ({ page, api }) => {
	const dialog = await openNew(page);
	await dialog.getByLabel("Incoming Port").fill("abc");
	await dialog.getByLabel("Description").fill("Second");
	await save(dialog);
	await expect(dialog.getByRole("alert")).toContainText("incoming_port");
	expect(await listStreams(api)).toHaveLength(0);
	await expect(dialog.getByLabel("Description")).toHaveValue("Second");
	await expect(dialog.getByRole("button", { name: "Save" })).toBeEnabled();
});
