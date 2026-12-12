import type { Locator, Page } from "@playwright/test";
import {
	createAccessList,
	createCustomCertificate,
	deleteAllAccessLists,
	deleteAllCertificates,
	expect,
	test,
} from "./fixtures";
import { choose, openCard, openNew } from "./proxy-host-dialog";

const cf = { list: "rgb(15, 15, 15)", edge: "rgb(51, 51, 51)", picked: "rgb(38, 38, 38)" };

async function expectCloudflareList(page: Page, trigger: Locator) {
	await trigger.click();
	const list = page.getByRole("listbox");
	await expect(list).toBeVisible();
	const popup = list.locator("xpath=ancestor-or-self::*[contains(@class,'ring-1')][1]");
	await expect(popup).toHaveCSS("background-color", cf.list);
	await expect(popup).toHaveCSS("padding-top", "6px");
	await expect(popup).toHaveCSS("box-shadow", new RegExp(`${cf.edge.replace(/[()]/g, "\\$&")} 0px 0px 0px 1px`));
	// 4px from the box, below it, or above it when the box sits low in the window.
	const gap = async () => {
		const { top, bottom } = await trigger.evaluate((element) => element.getBoundingClientRect().toJSON());
		const box = await popup.boundingBox();
		if (!box) return null;
		return Math.round(box.y >= bottom ? box.y - bottom : top - (box.y + box.height));
	};
	await expect.poll(gap).toBe(4);
	const options = list.getByRole("option");
	for (const option of await options.all()) {
		expect((await option.boundingBox())?.height, (await option.textContent()) ?? "").toBe(33);
		await expect(option).toHaveCSS("border-top-left-radius", "4px");
	}
	const picked = list.locator('[role=option][aria-selected="true"]');
	await expect(picked).toHaveCSS("background-color", cf.picked);
	expect((await picked.locator("svg").last().boundingBox())?.width).toBe(14);
	return list;
}

test("a dropdown's list matches Cloudflare's: 6px padding, 33px rows, tick on the picked row", async ({ page }) => {
	const dialog = await openNew(page);
	await expectCloudflareList(page, dialog.getByLabel("Scheme"));
});

test("certificate choices are one line each, with a short grey note on the right", async ({ page, api }) => {
	await deleteAllCertificates(api);
	await createCustomCertificate(api, "Picker test certificate");
	const dialog = await openNew(page);
	await openCard(dialog, "TLS");
	const list = await expectCloudflareList(page, dialog.getByLabel("TLS Certificate", { exact: true }));
	await expect(list.getByRole("option", { name: "None", exact: true })).toBeVisible();
	const request = list.getByRole("option", { name: /Request a new Certificate/ });
	const note = request.getByText("with Certbot");
	await expect(note).toHaveCSS("color", "rgb(161, 161, 161)");
	const row = await request.boundingBox();
	const noteBox = await note.boundingBox();
	expect(
		Math.round((row?.x ?? 0) + (row?.width ?? 0) - ((noteBox?.x ?? 0) + (noteBox?.width ?? 0))),
	).toBeLessThanOrEqual(32);
	await expect(list.getByRole("option", { name: /Picker test certificate/ }).getByText(/^Expires/)).toBeVisible();
});

test("access choices are one line too, and access lists note just their users and rules", async ({ page, api }) => {
	await deleteAllAccessLists(api);
	await createAccessList(api, "Picker family");
	const dialog = await openNew(page);
	const types = await expectCloudflareList(page, dialog.getByLabel("Access", { exact: true }));
	await expect(
		types.getByRole("option", { name: /Publicly Accessible/ }).getByText("No basic auth required"),
	).toBeVisible();
	await types.getByRole("option", { name: /Custom/ }).click();
	await dialog.getByRole("button", { name: "Add", exact: true }).click();
	const lists = await expectCloudflareList(page, dialog.getByLabel("Access List 1", { exact: true }));
	await expect(
		lists.getByRole("option", { name: /Picker family/ }).getByText("1 user, 0 rules", { exact: true }),
	).toBeVisible();
});

test("on a phone the choice's name stays whole and the grey note gives way", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const dialog = await openNew(page);
	await dialog.getByLabel("Access", { exact: true }).click();
	const option = page.getByRole("option", { name: /Publicly Accessible/ });
	const label = option.getByText("Publicly Accessible", { exact: true });
	await expect(label).toBeVisible();
	expect(await label.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
	const row = await option.boundingBox();
	const note = await option.getByText("No basic auth required").boundingBox();
	expect((note?.x ?? 0) + (note?.width ?? 0)).toBeLessThanOrEqual((row?.x ?? 0) + (row?.width ?? 0) - 24);
});

async function expectEscapeKeeps(
	page: Page,
	dialog: Locator,
	trigger: Locator,
	value: RegExp,
	browse: () => Promise<void>,
) {
	await trigger.click();
	await expect(page.getByRole("listbox")).toBeVisible();
	await browse();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("listbox")).toBeHidden();
	await expect(trigger).toBeFocused();
	await expect(trigger).toHaveText(value);
	await expect(dialog).toBeVisible();
	await expect(dialog).toHaveAttribute("data-open");
	await expect(page.getByRole("alertdialog")).toHaveCount(0);
}

test("Escape closes the Scheme list and leaves the popup, the choice and the focus where they were", async ({
	page,
}) => {
	const dialog = await openNew(page);
	const scheme = dialog.getByLabel("Scheme");
	await choose(page, scheme, "https");
	await expectEscapeKeeps(page, dialog, scheme, /^https:\/\//, () => page.keyboard.press("ArrowUp"));
});

test("Escape closes the certificate search and leaves the popup, the choice and the focus where they were", async ({
	page,
	api,
}) => {
	await deleteAllCertificates(api);
	await createCustomCertificate(api, "Escape test certificate");
	const dialog = await openNew(page);
	await openCard(dialog, "TLS");
	const certificate = dialog.getByLabel("TLS Certificate", { exact: true });
	await choose(page, certificate, /Escape test certificate/);
	await expectEscapeKeeps(page, dialog, certificate, /Escape test certificate/, () => page.keyboard.type("none"));
});

test("Escape closes the Access list and leaves the popup, the choice and the focus where they were", async ({
	page,
}) => {
	const dialog = await openNew(page);
	const access = dialog.getByLabel("Access", { exact: true });
	await choose(page, access, /Custom/);
	await expectEscapeKeeps(page, dialog, access, /Custom/, () => page.keyboard.press("ArrowUp"));
});
