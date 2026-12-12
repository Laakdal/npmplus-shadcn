import type { Page } from "@playwright/test";

type ApiCertificate = Record<string, unknown> & { id: number };

const owner = {
	id: 1,
	created_on: "2026-12-01 09:00:00",
	modified_on: "2026-12-01 09:00:00",
	is_disabled: false,
	email: "admin@example.com",
	name: "Administrator",
	nickname: "Admin",
	avatar: "",
	roles: ["admin"],
};

/** A certificate as the API lists it, made up so that no test asks Let's Encrypt for one. */
export function fakeCertificate(id: number, data: Record<string, unknown>): ApiCertificate {
	return {
		id,
		created_on: "2026-12-01 10:00:00",
		modified_on: "2026-12-01 10:00:00",
		owner_user_id: 1,
		provider: "letsencrypt",
		nice_name: "",
		domain_names: [],
		expires_on: "2027-03-01 10:00:00",
		meta: {},
		owner,
		dead_hosts: [],
		proxy_hosts: [],
		redirection_hosts: [],
		streams: [],
		...data,
	};
}

export const httpCertificate = fakeCertificate(901, {
	nice_name: "web.example.com",
	domain_names: ["web.example.com", "www.web.example.com"],
});

export const dnsCertificate = fakeCertificate(902, {
	nice_name: "*.dns.example.com",
	domain_names: ["*.dns.example.com"],
	meta: { dns_challenge: true, dns_provider: "cloudflare" },
});

export const expiredCertificate = fakeCertificate(903, {
	nice_name: "old.example.com",
	domain_names: ["old.example.com"],
	expires_on: "2020-01-01 10:00:00",
});

/** Answers the certificate list in the browser with these, after the real ones. */
export async function listAlso(page: Page, extra: ApiCertificate[]) {
	await page.route(/\/api\/nginx\/certificates(\?|$)/, async (route) => {
		if (route.request().method() !== "GET") return route.fallback();
		const response = await route.fetch();
		return route.fulfill({ response, json: [...(await response.json()), ...extra] });
	});
}

/** Answers Let's Encrypt calls in the browser, so nothing reaches it; returns the payloads sent. */
export async function catchLetsEncrypt(page: Page) {
	const sent: unknown[] = [];
	await page.route(/\/api\/nginx\/certificates(\?|$)/, (route) => {
		if (route.request().method() !== "POST") return route.fallback();
		sent.push(route.request().postDataJSON());
		return route.fulfill({ status: 201, json: fakeCertificate(950, route.request().postDataJSON()) });
	});
	await page.route("**/api/nginx/certificates/test-http", (route) =>
		route.fulfill({
			json: (route.request().postDataJSON().domains as string[]).map((domain) => ({ domain, status: "ok" })),
		}),
	);
	return sent;
}
