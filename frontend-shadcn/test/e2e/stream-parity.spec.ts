import type { APIRequestContext, Locator, Page } from "@playwright/test";
import {
	createCustomCertificate,
	createMtlsCertificate,
	createStream,
	deleteAllCertificates,
	deleteAllProxyHosts,
	deleteAllStreams,
	expect,
} from "./fixtures";
import { chooseOriginal, normalizedStreams, saveOriginal, test } from "./original";
import { choose, openCard, option, save } from "./proxy-host-dialog";

test.beforeEach(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) {
		await deleteAllStreams(target);
		// Proxy hosts left by other specs may use a certificate, and nginx breaks when it goes.
		await deleteAllProxyHosts(target);
		await deleteAllCertificates(target);
	}
});
test.afterAll(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) await deleteAllStreams(target);
});

async function storedStream(api: APIRequestContext) {
	const streams = await normalizedStreams(api);
	expect(streams).toHaveLength(1);
	return streams[0];
}

const ourDialog = (page: Page) => page.getByRole("dialog", { name: /^(Add|Edit) Stream$/ });

async function openNewOurs(page: Page) {
	await page.goto("/nginx/stream");
	await page.getByRole("button", { name: "Add Stream" }).first().click();
	const dialog = ourDialog(page);
	await dialog.getByLabel("Incoming Port").fill("9140");
	await dialog.getByLabel("Forward Host").fill("10.0.0.7");
	await dialog.getByLabel("Forward Port").fill("9141");
	return dialog;
}

async function openNewOriginal(page: Page): Promise<Locator> {
	await page.goto("/nginx/stream");
	await page.getByRole("button", { name: "Add Stream" }).first().click();
	const modal = page.locator(".modal.show");
	await modal.locator("#incomingPort").fill("9140");
	await modal.locator("#forwardingHost").fill("10.0.0.7");
	// The original's length check fails on a port box that was never typed in, so it can't save without one.
	await modal.locator("#forwardingPort").fill("9141");
	return modal;
}

async function openEditOurs(page: Page) {
	await page.goto("/nginx/stream");
	await page.getByRole("button", { name: "Edit" }).click();
	return ourDialog(page);
}

async function openEditOriginal(page: Page): Promise<Locator> {
	await page.goto("/nginx/stream");
	await page
		.getByRole("row", { name: /10\.0\.0\.7/ })
		.getByRole("button")
		.last()
		.click();
	await page.getByRole("link", { name: "Edit" }).click();
	return page.locator(".modal.show");
}

/** Both sides get the same certificate and mTLS certificate, and a stream that uses them with every TCP option. */
async function seedSecuredStream(api: APIRequestContext, originalApi: APIRequestContext) {
	for (const target of [api, originalApi]) {
		const { id: certificate_id } = await createCustomCertificate(target, "Test certificate");
		const { id: mtls } = await createMtlsCertificate(target, "Client CA");
		await createStream(target, {
			npmplus_proxy_protocol_forwarding: true,
			npmplus_proxy_tls: true,
			certificate_id,
			meta: { directory: "Media", npmplus_mtls_certificate_id: mtls, npmplus_mtls_verify_client_optional: true },
		});
	}
}

test("new stream, untouched", async ({ page, api, originalPage, originalApi }) => {
	const dialog = await openNewOurs(page);
	await save(dialog);
	await expect(dialog).toBeHidden();

	await saveOriginal(await openNewOriginal(originalPage));

	expect(await storedStream(api)).toEqual(await storedStream(originalApi));
});

test("a forwarding port typed and cleared again is sent as null", async ({ page, api, originalPage, originalApi }) => {
	const dialog = await openNewOurs(page);
	await dialog.getByLabel("Forward Port").fill("");
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openNewOriginal(originalPage);
	await modal.locator("#forwardingPort").fill("");
	await saveOriginal(modal);

	const ours = await storedStream(api);
	expect(ours).toEqual(await storedStream(originalApi));
	expect(ours.forwarding_port).toBeNull();
});

test("new stream with every field changed", async ({ page, api, originalPage, originalApi }) => {
	for (const target of [api, originalApi]) {
		await createCustomCertificate(target, "Test certificate");
		await createMtlsCertificate(target, "Client CA");
	}

	const dialog = await openNewOurs(page);
	await dialog.getByLabel("Incoming Port").fill("9140-9145");
	await dialog.getByLabel("Forward Port").fill("7000");
	await dialog.getByLabel("Description").fill("Game server");
	await option(dialog, "Proxy Protocol v1").click();
	await option(dialog, "TLS to upstream").click();
	await dialog.getByLabel("Group").fill(" Media ");
	await openCard(dialog, "TLS");
	await choose(page, dialog.getByLabel("TLS Certificate", { exact: true }), /Test certificate/);
	await choose(page, dialog.getByLabel("mTLS Certificate", { exact: true }), /Client CA/);
	await option(dialog, "Make mTLS Optional").click();
	await openCard(dialog, "Advanced");
	await dialog.getByRole("textbox", { name: "Custom Nginx Configuration" }).fill("proxy_timeout 1m;");
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openNewOriginal(originalPage);
	await modal.locator("#incomingPort").fill("9140-9145");
	await modal.locator("#forwardingPort").fill("7000");
	await modal.locator("#npmplusDescription").fill("Game server");
	await modal.locator("#npmplusProxyProtocolForwarding").check();
	await modal.locator("#npmplusProxyTls").check();
	await modal.locator('a[href="#tab-ssl"]').click();
	await chooseOriginal(originalPage, modal.getByRole("combobox").first(), /Test certificate/);
	await chooseOriginal(originalPage, modal.getByRole("combobox").nth(1), /Client CA/);
	await modal.getByRole("checkbox", { name: "Make mTLS Optional" }).check();
	await modal.locator('a[href="#tab-advanced"]').click();
	await modal.getByRole("textbox").first().fill("proxy_timeout 1m;");
	await modal.locator('[id="meta.directory"]').fill(" Media ");
	await saveOriginal(modal);

	const ours = await storedStream(api);
	expect(ours).toEqual(await storedStream(originalApi));
	expect(ours).toMatchObject({
		incoming_port: "9140-9145",
		certificate: "Test certificate",
		meta: { directory: "Media" },
	});
});

test("UDP switched on clears proxy protocol, TLS to upstream, the certificate and mTLS", async ({
	page,
	api,
	originalPage,
	originalApi,
}) => {
	await seedSecuredStream(api, originalApi);

	const dialog = await openEditOurs(page);
	await option(dialog, "UDP").click();
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openEditOriginal(originalPage);
	await modal.locator("#udpForwarding").check();
	await saveOriginal(modal);

	const ours = await storedStream(api);
	expect(ours).toEqual(await storedStream(originalApi));
	expect(ours).toMatchObject({ udp_forwarding: true, certificate: 0, npmplus_proxy_tls: false });
});

test("TCP switched off turns UDP on and keeps mTLS, as the original does", async ({
	page,
	api,
	originalPage,
	originalApi,
}) => {
	await seedSecuredStream(api, originalApi);

	const dialog = await openEditOurs(page);
	await option(dialog, "TCP").click();
	await save(dialog);
	await expect(dialog).toBeHidden();

	const modal = await openEditOriginal(originalPage);
	await modal.locator("#tcpForwarding").uncheck();
	await saveOriginal(modal);

	const ours = await storedStream(api);
	expect(ours).toEqual(await storedStream(originalApi));
	expect(ours).toMatchObject({
		tcp_forwarding: false,
		udp_forwarding: true,
		meta: { npmplus_mtls_verify_client_optional: true },
	});
});

const seeds = {
	defaults: {},
	"every option": {
		incoming_port: "9150-9155",
		forwarding_port: "7000",
		udp_forwarding: true,
		npmplus_proxy_protocol_forwarding: true,
		npmplus_proxy_tls: true,
		npmplus_advanced_config: "proxy_timeout 1m;",
		npmplus_description: "Game server",
	},
};

for (const [name, seed] of Object.entries(seeds)) {
	test(`open and save unchanged: ${name}`, async ({ page, api, originalPage, originalApi }) => {
		for (const target of [api, originalApi]) {
			const { id: certificate_id } = await createCustomCertificate(target, "Test certificate");
			const { id: mtls } = await createMtlsCertificate(target, "Client CA");
			await createStream(target, {
				...seed,
				certificate_id,
				meta: {
					directory: "Media",
					npmplus_mtls_certificate_id: mtls,
					npmplus_mtls_verify_client_optional: true,
				},
			});
		}
		const seeded = await storedStream(api);

		await save(await openEditOurs(page));
		await expect(ourDialog(page)).toBeHidden();

		await saveOriginal(await openEditOriginal(originalPage));

		const ours = await storedStream(api);
		expect(ours).toEqual(await storedStream(originalApi));
		// Both popups send an empty description as "". Nothing else may change.
		expect(ours).toEqual({ ...seeded, npmplus_description: seeded.npmplus_description ?? "" });
	});
}
