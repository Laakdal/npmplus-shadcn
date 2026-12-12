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

/** Opens a folding card in the popup by its title. Details is the part above the cards, always shown. */
export async function openCard(dialog: Locator, name: string | RegExp) {
	if (name === "Details" || (name instanceof RegExp && name.source.includes("Details"))) return;
	const title = typeof name === "string" ? new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) : name;
	const header = cardHeader(dialog, title);
	// The popup may still be rendering, and counting the fold line below doesn't wait.
	await header.waitFor({ state: "attached" });
	await openAdditionalSettings(dialog);
	if ((await header.getAttribute("aria-expanded")) !== "true") await header.click();
}

/** Popups with folded cards hide them all under this line until it opens, unless one of them is customized. */
export async function openAdditionalSettings(dialog: Locator) {
	const additional = cardHeader(dialog, /^Additional settings/);
	if ((await additional.count()) && (await additional.getAttribute("aria-expanded")) !== "true")
		await additional.click();
}

/** The headers of the cards themselves, without the Additional settings line or folding boxes inside a card. */
export const cardHeaders = (dialog: Locator) =>
	dialog.locator("[data-slot=collapsible-trigger]").filter({ hasText: /Using defaults|customized/ });

export const cardHeader = (dialog: Locator, title: RegExp) =>
	dialog.locator("[data-slot=collapsible-trigger]").filter({ hasText: title }).first();

/** The folding part of a card, found by its header's title. */
export const cardPanel = (dialog: Locator, title: RegExp) =>
	cardHeader(dialog, title).locator("xpath=following-sibling::*[@data-slot='collapsible-content'][1]");
