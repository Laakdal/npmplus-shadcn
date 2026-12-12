import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
	type APIRequestContext,
	type APIResponse,
	type BrowserContext,
	test as base,
	expect,
	request,
} from "@playwright/test";

export { expect };

export const OURS = process.env.E2E_OURS ?? "https://localhost:8181";
export const ORIGINAL = process.env.E2E_ORIGINAL ?? "https://localhost:8182";
export const ADMIN = { email: "admin@example.com", password: "test-password-123" };

const authDir = path.join(import.meta.dirname, "..", ".auth", process.env.E2E_OURS ? new URL(OURS).port : "");
const composeFile = path.join(import.meta.dirname, "..", "compose.yaml");
export const authFile = (name: "ours" | "original") => path.join(authDir, `${name}.json`);
export const certFile = (name: "cert.pem" | "key.pem") => path.join(authDir, name);

export type ApiProxyHost = Record<string, any>;
type Credentials = { email: string; password: string };
type PermissionLevel = "manage" | "view" | "hidden";

export function compose(...args: string[]): string {
	const override = process.env.E2E_COMPOSE_OVERRIDE;
	const files = ["-f", composeFile, ...(override ? ["-f", override] : [])];
	return execFileSync("docker", ["compose", ...files, ...args], { encoding: "utf8", stdio: "pipe" });
}

/** Restarts our container, which also resets NPMplus's sign-in limiter. */
export async function restartApp(): Promise<void> {
	compose("restart", "shadcn");
	compose("up", "-d", "--wait", "--no-build", "shadcn");
}

async function json(response: APIResponse): Promise<any> {
	if (!response.ok()) throw new Error(`${response.url()} answered ${response.status()}: ${await response.text()}`);
	return response.json();
}

/** Whether NPMplus has users yet. Until then it shows first-run setup instead of signing in. */
export async function isSetUp(origin: string): Promise<boolean> {
	const client = await request.newContext({ baseURL: origin, ignoreHTTPSErrors: true });
	const { setup } = await json(await client.get("/api/"));
	await client.dispose();
	return setup;
}

export async function createSession(origin: string, user: Credentials) {
	const client = await request.newContext({ baseURL: origin, ignoreHTTPSErrors: true });
	const { expires } = await json(
		await client.post("/api/tokens", { data: { identity: user.email, secret: user.password } }),
	);
	const { cookies } = await client.storageState();
	await client.dispose();
	return {
		cookies,
		origins: [{ origin, localStorage: [{ name: "authentications", value: JSON.stringify([{ expires }]) }] }],
	};
}

export async function createProxyHost(
	api: APIRequestContext,
	overrides: Partial<ApiProxyHost> = {},
): Promise<ApiProxyHost> {
	const data = {
		domain_names: ["app.example.com"],
		forward_scheme: "http",
		forward_host: "10.0.0.5",
		forward_port: 5678,
		...overrides,
	};
	return json(await api.post("/api/nginx/proxy-hosts", { data }));
}

export async function listProxyHosts(api: APIRequestContext): Promise<ApiProxyHost[]> {
	return json(await api.get("/api/nginx/proxy-hosts"));
}

export async function deleteAllProxyHosts(api: APIRequestContext): Promise<void> {
	for (const host of await listProxyHosts(api)) {
		await json(await api.delete(`/api/nginx/proxy-hosts/${host.id}`));
	}
}

export async function createRedirectionHost(
	api: APIRequestContext,
	overrides: Partial<ApiProxyHost> = {},
): Promise<ApiProxyHost> {
	const data = {
		domain_names: ["app.old.example.com"],
		forward_scheme: "https",
		forward_domain_name: "new.example.com",
		forward_http_code: 301,
		...overrides,
	};
	return json(await api.post("/api/nginx/redirection-hosts", { data }));
}

export async function listRedirectionHosts(api: APIRequestContext): Promise<ApiProxyHost[]> {
	return json(await api.get("/api/nginx/redirection-hosts"));
}

export async function deleteAllRedirectionHosts(api: APIRequestContext): Promise<void> {
	for (const host of await listRedirectionHosts(api)) {
		await json(await api.delete(`/api/nginx/redirection-hosts/${host.id}`));
	}
}

/** 404 host specs use domains under gone.example.com, which no other host spec uses, so they never clash. */
export async function createDeadHost(
	api: APIRequestContext,
	overrides: Partial<ApiProxyHost> = {},
): Promise<ApiProxyHost> {
	const data = { domain_names: ["app.gone.example.com"], ...overrides };
	return json(await api.post("/api/nginx/dead-hosts", { data }));
}

export async function listDeadHosts(api: APIRequestContext): Promise<ApiProxyHost[]> {
	return json(await api.get("/api/nginx/dead-hosts"));
}

export async function deleteAllDeadHosts(api: APIRequestContext): Promise<void> {
	for (const host of await listDeadHosts(api)) {
		await json(await api.delete(`/api/nginx/dead-hosts/${host.id}`));
	}
}

/** Stream specs listen on ports from 9100, which nothing else in the container uses. */
export async function createStream(
	api: APIRequestContext,
	overrides: Partial<ApiProxyHost> = {},
): Promise<ApiProxyHost> {
	const data = {
		incoming_port: "9100",
		forwarding_host: "10.0.0.7",
		forwarding_port: "9101",
		tcp_forwarding: true,
		...overrides,
	};
	return json(await api.post("/api/nginx/streams", { data }));
}

export async function listStreams(api: APIRequestContext): Promise<ApiProxyHost[]> {
	return json(await api.get("/api/nginx/streams"));
}

export async function deleteAllStreams(api: APIRequestContext): Promise<void> {
	for (const stream of await listStreams(api)) {
		await json(await api.delete(`/api/nginx/streams/${stream.id}`));
	}
}

export async function createUser(api: APIRequestContext, permissions: Record<string, PermissionLevel>) {
	const email = `user-${Date.now()}@example.com`;
	const password = "test-password-456";
	// The password is set after creating the user: NPMplus gives a user created with one the
	// permissions row of its password's ID, which drifts once users are added without passwords.
	const { id } = await json(
		await api.post("/api/users", { data: { name: "Test User", nickname: "Tester", email, roles: [] } }),
	);
	await json(await api.put(`/api/users/${id}/auth`, { data: { type: "password", secret: password } }));
	await json(await api.put(`/api/users/${id}/permissions`, { data: { visibility: "all", ...permissions } }));
	return { id: id as number, email, password };
}

export async function deleteUser(api: APIRequestContext, id: number): Promise<void> {
	await json(await api.delete(`/api/users/${id}`));
}

export async function createAccessList(api: APIRequestContext, name: string): Promise<{ id: number }> {
	const items = [{ username: "guest", password: "guest-password" }];
	return json(await api.post("/api/nginx/access-lists", { data: { name, items } }));
}

export async function deleteAllAccessLists(api: APIRequestContext): Promise<void> {
	for (const { id } of await json(await api.get("/api/nginx/access-lists"))) {
		await json(await api.delete(`/api/nginx/access-lists/${id}`));
	}
}

const pem = (file: "cert.pem" | "key.pem") => ({
	name: file,
	mimeType: "application/x-pem-file",
	buffer: readFileSync(certFile(file)),
});

export async function createCustomCertificate(api: APIRequestContext, name: string): Promise<{ id: number }> {
	const certificate = await json(
		await api.post("/api/nginx/certificates", { data: { provider: "other", nice_name: name } }),
	);
	await json(
		await api.post(`/api/nginx/certificates/${certificate.id}/upload`, {
			multipart: { certificate: pem("cert.pem"), certificate_key: pem("key.pem") },
		}),
	);
	return certificate;
}

/** A client CA for mTLS: the certificate file only, no key. */
export async function createMtlsCertificate(api: APIRequestContext, name: string): Promise<{ id: number }> {
	const certificate = await json(
		await api.post("/api/nginx/certificates", { data: { provider: "mtls", nice_name: name } }),
	);
	await json(
		await api.post(`/api/nginx/certificates/${certificate.id}/upload`, {
			multipart: { certificate: pem("cert.pem") },
		}),
	);
	return certificate;
}

export async function deleteAllCertificates(api: APIRequestContext): Promise<void> {
	for (const { id } of await json(await api.get("/api/nginx/certificates"))) {
		await json(await api.delete(`/api/nginx/certificates/${id}`));
	}
}

interface Guard {
	problems: string[];
	expectProblems: () => void;
	watch: (context: BrowserContext) => Promise<void>;
}

interface Fixtures {
	api: APIRequestContext;
	guard: Guard;
	signInAs: (user: Credentials) => Promise<BrowserContext>;
}

export const test = base.extend<Fixtures>({
	guard: [
		async ({ context }, use) => {
			const problems: string[] = [];
			let expected = false;
			const watch = async (target: BrowserContext) => {
				await target.exposeFunction("__reportViolation", (text: string) => problems.push(text));
				await target.addInitScript(() => {
					document.addEventListener("securitypolicyviolation", (event) => {
						(window as any).__reportViolation(`${event.effectiveDirective} blocked ${event.blockedURI}`);
					});
				});
				target.on("weberror", (error) => problems.push(`uncaught ${error.error().message}`));
				target.on("request", (req) => {
					const url = new URL(req.url());
					if (url.protocol.startsWith("http") && url.origin !== OURS)
						problems.push(`left the site for ${req.url()}`);
				});
			};
			await watch(context);
			await use({
				problems,
				expectProblems: () => {
					expected = true;
				},
				watch,
			});
			if (!expected) expect(problems).toEqual([]);
		},
		{ auto: true },
	],

	api: async ({ playwright }, use) => {
		const api = await playwright.request.newContext({
			baseURL: OURS,
			ignoreHTTPSErrors: true,
			storageState: authFile("ours"),
			// NPMplus reloads nginx after each change, which can close a connection just as it is reused.
			extraHTTPHeaders: { connection: "close" },
		});
		await use(api);
		await api.dispose();
	},

	signInAs: async ({ browser, guard }, use) => {
		const contexts: BrowserContext[] = [];
		await use(async (user) => {
			const context = await browser.newContext({
				baseURL: OURS,
				ignoreHTTPSErrors: true,
				storageState: await createSession(OURS, user),
			});
			contexts.push(context);
			await guard.watch(context);
			return context;
		});
		await Promise.all(contexts.map((context) => context.close()));
	},
});
