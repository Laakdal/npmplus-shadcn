import { expect, type Locator, type Page } from "@playwright/test";

/** Found by title, because Base UI's toasts are dialogs too. */
export const proxyHostDialog = (page: Page) => page.getByRole("dialog", { name: /^(Add|Edit) Proxy Host$/ });

export async function openNew(page: Page) {
	await page.goto("/nginx/proxy");
	await page.getByRole("button", { name: "Add Proxy Host" }).first().click();
	return proxyHostDialog(page);
}

export async function openEdit(page: Page) {
	await page.getByRole("button", { name: "Edit" }).click();
	return proxyHostDialog(page);
}

export const option = (container: Locator, name: string) => container.getByRole("switch", { name });

export const save = (dialog: Locator) => dialog.getByRole("button", { name: "Save" }).click();

export async function fillDestination(container: Locator, host = "10.0.0.9", port = "8080") {
	await container.getByLabel("Forward Hostname / IP / Path").fill(host);
	await container.getByLabel("Forward Port").fill(port);
}

export async function choose(page: Page, trigger: Locator, name: string | RegExp) {
	await trigger.click();
	await page.getByRole("option", { name }).click();
	await expect(page.getByRole("listbox")).toBeHidden();
}
