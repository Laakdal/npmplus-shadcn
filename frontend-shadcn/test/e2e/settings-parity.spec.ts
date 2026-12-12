import type { APIRequestContext, Page } from "@playwright/test";
import { createUser, deleteUser, expect } from "./fixtures";
import { test } from "./original";

const reset = (api: APIRequestContext) =>
	api.put("/api/settings/default-site", { data: { value: "congratulations", meta: { redirect: "", html: "" } } });

const stored = async (api: APIRequestContext) => {
	const { value, meta } = await (await api.get("/api/settings/default-site")).json();
	return { value, meta };
};

test.beforeEach(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) await reset(target);
});
test.afterAll(async ({ api, originalApi }) => {
	for (const target of [api, originalApi]) await reset(target);
});

/** The same steps in each UI: pick a choice, then type into the box it shows. */
interface Steps {
	choice: string;
	redirect?: string;
	html?: string;
}

async function inOurs(page: Page, { choice, redirect, html }: Steps) {
	await page.getByRole("radio", { name: choice }).click();
	if (redirect !== undefined) await page.getByRole("textbox", { name: "Redirect" }).fill(redirect);
	if (html !== undefined) await page.getByRole("textbox", { name: "Custom HTML" }).fill(html);
}

async function inOriginal(page: Page, { choice, redirect, html }: Steps) {
	await page.locator(".form-selectgroup-label").filter({ hasText: choice }).click();
	if (redirect !== undefined) await page.locator("#redirect").fill(redirect);
	if (html !== undefined) await page.locator("textarea").fill(html);
}

async function saveOurs(page: Page) {
	await page.getByRole("button", { name: "Save changes" }).click();
	await expect(page.getByText("Setting has been saved")).toBeVisible();
}

async function saveOriginal(page: Page) {
	const saved = page.waitForResponse(
		(r) => r.url().endsWith("/api/settings/default-site") && r.request().method() === "PUT",
	);
	await page.getByRole("button", { name: "Save" }).click();
	expect((await saved).ok()).toBe(true);
}

async function saveBoth(page: Page, originalPage: Page, ...steps: Steps[]) {
	await page.goto("/settings");
	await originalPage.goto("/settings");
	for (const step of steps) {
		await inOurs(page, step);
		await inOriginal(originalPage, step);
	}
	await saveOurs(page);
	await saveOriginal(originalPage);
}

for (const choice of ["404 Page", "No Response (444)", "Congratulations Page"]) {
	test(`choosing "${choice}" saves the same setting in both UIs`, async ({
		page,
		originalPage,
		api,
		originalApi,
	}) => {
		await saveBoth(page, originalPage, { choice });
		expect(await stored(api)).toEqual(await stored(originalApi));
	});
}

test("a redirect saves the same address in both UIs", async ({ page, originalPage, api, originalApi }) => {
	await saveBoth(page, originalPage, { choice: "Redirect", redirect: "https://www.example.com/" });
	const ours = await stored(api);
	expect(ours).toEqual({ value: "redirect", meta: { redirect: "https://www.example.com/", html: "" } });
	expect(ours).toEqual(await stored(originalApi));
});

test("custom HTML saves the same page in both UIs", async ({ page, originalPage, api, originalApi }) => {
	await saveBoth(page, originalPage, { choice: "Custom HTML", html: "<h1>Nothing here</h1>" });
	const ours = await stored(api);
	expect(ours).toEqual({ value: "html", meta: { redirect: "", html: "<h1>Nothing here</h1>" } });
	expect(ours).toEqual(await stored(originalApi));
});

test("an address typed before choosing another page is kept in both UIs", async ({
	page,
	originalPage,
	api,
	originalApi,
}) => {
	await saveBoth(
		page,
		originalPage,
		{ choice: "Redirect", redirect: "https://www.example.com/" },
		{ choice: "404 Page" },
	);
	const ours = await stored(api);
	expect(ours).toEqual({ value: "404", meta: { redirect: "https://www.example.com/", html: "" } });
	expect(ours).toEqual(await stored(originalApi));
});

test("an empty redirect address or HTML page is refused, and nothing is saved", async ({ page, api }) => {
	const puts: string[] = [];
	page.on("request", (r) => r.method() === "PUT" && puts.push(r.url()));
	await page.goto("/settings");
	for (const choice of ["Redirect", "Custom HTML"]) {
		await page.getByRole("radio", { name: choice }).click();
		await page.getByRole("button", { name: "Save changes" }).click();
		await expect(page.getByText("This is required")).toBeVisible();
	}
	expect(puts).toEqual([]);
	expect((await stored(api)).value).toBe("congratulations");
});

test("opening a saved setting and saving it unchanged keeps it as it was", async ({ page, api }) => {
	const saved = { value: "html", meta: { redirect: "https://www.example.com/", html: "<p>Hello</p>" } };
	await api.put("/api/settings/default-site", { data: saved });
	await page.goto("/settings");
	await expect(page.getByRole("radio", { name: "Custom HTML" })).toBeChecked();
	await expect(page.getByRole("textbox", { name: "Custom HTML" })).toHaveValue("<p>Hello</p>");
	await saveOurs(page);
	expect(await stored(api)).toEqual(saved);
});

test("only admins see the settings", async ({ api, signInAs }) => {
	const user = await createUser(api, { proxy_hosts: "manage" });
	try {
		const page = await (await signInAs(user)).newPage();
		await page.goto("/settings");
		await expect(page.getByRole("radio")).toHaveCount(0);
		await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
	} finally {
		await deleteUser(api, user.id);
	}
});
