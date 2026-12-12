import type { APIRequestContext, Page } from "@playwright/test";
import { expect } from "./fixtures";

export interface ApiUser {
	id: number;
	name: string;
	nickname: string;
	email: string;
	roles: string[];
	is_disabled: boolean;
	permissions?: Record<string, string>;
}

/** The signed-in admin. Fails rather than return nothing, so the helpers below never lose track of it. */
export async function me(api: APIRequestContext): Promise<ApiUser> {
	const response = await api.get("/api/users/me");
	expect(response.ok(), await response.text()).toBe(true);
	const user: ApiUser = await response.json();
	expect(user.id).toBeGreaterThan(0);
	return user;
}

/** Adds a user straight through the API, with *.example.com addresses only. */
export async function seedUser(api: APIRequestContext, data: Partial<ApiUser> & { name: string }): Promise<ApiUser> {
	const slug = data.name.toLowerCase().replace(/[^a-z]+/g, "-");
	const response = await api.post("/api/users", {
		data: { nickname: data.name.split(" ")[0], email: `${slug}@people.example.com`, roles: [], ...data },
	});
	expect(response.ok(), await response.text()).toBe(true);
	return response.json();
}

/** Deletes every user but the signed-in admin, which is left out by ID. */
export async function deleteOtherUsers(api: APIRequestContext): Promise<void> {
	const { id: own } = await me(api);
	for (const user of (await (await api.get("/api/users")).json()) as ApiUser[]) {
		if (user.id === own) continue;
		const response = await api.delete(`/api/users/${user.id}`);
		expect(response.ok(), await response.text()).toBe(true);
	}
}

/**
 * Answers any change to the signed-in admin in the browser, so a broken guard can't lock
 * the test container's only admin out. The returned list holds the changes that were tried.
 */
export async function shieldOwnAccount(page: Page, api: APIRequestContext): Promise<string[]> {
	const own = await me(api);
	const tried: string[] = [];
	await page.route(new RegExp(`/api/users/${own.id}(/|$)`), (route) => {
		if (route.request().method() === "GET") return route.fallback();
		tried.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
		return route.fulfill({ json: own });
	});
	return tried;
}
