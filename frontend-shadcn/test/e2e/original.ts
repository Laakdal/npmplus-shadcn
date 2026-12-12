import type { APIRequestContext, Locator, Page } from "@playwright/test";
import {
	type ApiProxyHost,
	authFile,
	test as base,
	expect,
	listDeadHosts,
	listProxyHosts,
	listRedirectionHosts,
	listStreams,
	ORIGINAL,
} from "./fixtures";

export const test = base.extend<{ originalApi: APIRequestContext; originalPage: Page }>({
	originalApi: async ({ playwright }, use) => {
		const api = await playwright.request.newContext({
			baseURL: ORIGINAL,
			ignoreHTTPSErrors: true,
			storageState: authFile("original"),
			extraHTTPHeaders: { connection: "close" },
		});
		await use(api);
		await api.dispose();
	},
	originalPage: async ({ browser }, use) => {
		const context = await browser.newContext({
			baseURL: ORIGINAL,
			ignoreHTTPSErrors: true,
			storageState: authFile("original"),
		});
		await use(await context.newPage());
		await context.close();
	},
});

function omit<T extends object, K extends keyof T>(value: T, ...keys: K[]): Omit<T, K> {
	return Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key as K))) as Omit<T, K>;
}

const names = async (api: APIRequestContext, url: string, key: string): Promise<Record<number, string>> =>
	Object.fromEntries(((await (await api.get(url)).json()) as ApiProxyHost[]).map((item) => [item.id, item[key]]));

/**
 * Stored proxy hosts, sorted by domain, comparable between the two containers:
 * IDs, dates and owner are left out, and certificate and access list IDs become their names.
 */
export async function normalizedHosts(api: APIRequestContext): Promise<ApiProxyHost[]> {
	const certificates = await names(api, "/api/nginx/certificates", "nice_name");
	const lists = await names(api, "/api/nginx/access-lists", "name");
	const certificate = (id: number) => certificates[id] ?? id;
	const accessLists = (ids: number[] = []) => ids.map((id) => lists[id]).sort();
	return (await listProxyHosts(api))
		.map(
			(host): ApiProxyHost => ({
				...omit(host, "id", "created_on", "modified_on", "owner_user_id", "certificate_id"),
				certificate: certificate(host.certificate_id),
				npmplus_access_list_ids: accessLists(host.npmplus_access_list_ids),
				meta: { ...host.meta, npmplus_mtls_certificate_id: certificate(host.meta.npmplus_mtls_certificate_id) },
				locations: host.locations.map((location: ApiProxyHost) => ({
					...omit(location, "id"),
					npmplus_access_list_ids: accessLists(location.npmplus_access_list_ids),
				})),
			}),
		)
		.sort((a, b) => a.domain_names.join().localeCompare(b.domain_names.join()));
}

/** Stored redirection hosts, 404 hosts or streams, compared the same way as proxy hosts. */
async function normalizedPlainHosts(
	api: APIRequestContext,
	hosts: ApiProxyHost[],
	sortKey = (host: ApiProxyHost): string => host.domain_names.join(),
): Promise<ApiProxyHost[]> {
	const certificates = await names(api, "/api/nginx/certificates", "nice_name");
	const certificate = (id: number) => certificates[id] ?? id;
	return hosts
		.map(
			(host): ApiProxyHost => ({
				...omit(host, "id", "created_on", "modified_on", "owner_user_id", "certificate_id"),
				certificate: certificate(host.certificate_id),
				meta: {
					...host.meta,
					npmplus_mtls_certificate_id: certificate(host.meta.npmplus_mtls_certificate_id),
					// nginx names the failing file after the row's id, which differs between the containers.
					...(host.meta.nginx_err && {
						nginx_err: host.meta.nginx_err.replace(/\/\d+\.conf/g, "/<id>.conf"),
					}),
				},
			}),
		)
		.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
}

export const normalizedRedirectionHosts = async (api: APIRequestContext) =>
	normalizedPlainHosts(api, await listRedirectionHosts(api));

export const normalizedDeadHosts = async (api: APIRequestContext) =>
	normalizedPlainHosts(api, await listDeadHosts(api));

export const normalizedStreams = async (api: APIRequestContext) =>
	normalizedPlainHosts(api, await listStreams(api), (stream) => stream.incoming_port);

/** Opens the Reference's new-host popup and enters one domain name. */
export async function openNewOriginal(page: Page, domain: string): Promise<Locator> {
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Add Proxy Host" }).first().click();
	const modal = page.locator(".modal.show");
	await modal.locator("#domainNames input").first().fill(domain);
	await page.keyboard.press("Enter");
	return modal;
}

export async function openEditOriginal(page: Page, host: string): Promise<Locator> {
	await page.goto("/nginx/proxy");
	await page
		.getByRole("row", { name: new RegExp(host.replace(/\./g, "\\.")) })
		.getByRole("button")
		.last()
		.click();
	await page.getByRole("link", { name: "Edit" }).click();
	return page.locator(".modal.show");
}

export async function saveOriginal(modal: Locator): Promise<void> {
	await modal.getByRole("button", { name: "Save" }).click();
	await expect(modal).toBeHidden();
}

/** The Reference's react-select opens from the keyboard; a click lands on its placeholder. */
export async function chooseOriginal(page: Page, select: Locator, name: RegExp): Promise<void> {
	await select.focus();
	await page.keyboard.press("ArrowDown");
	await page.getByRole("listbox").getByRole("option", { name }).first().click();
}
