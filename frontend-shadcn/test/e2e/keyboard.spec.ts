import type { Locator, Page } from "@playwright/test";
import { ADMIN, deleteAllProxyHosts, expect, listProxyHosts, test } from "./fixtures";
import { proxyHostDialog } from "./proxy-host-dialog";

test.use({ storageState: { cookies: [], origins: [] } });

async function tabTo(page: Page, target: Locator) {
	await target.waitFor();
	for (let presses = 0; presses < 60; presses++) {
		await page.keyboard.press("Tab");
		// Base UI's invisible guards at the edges of a popup pass focus on.
		await page.waitForFunction(() => !document.activeElement?.hasAttribute("data-base-ui-focus-guard"), null, {
			timeout: 2000,
		});
		const invisible = await page.evaluate(async () => {
			const element = document.activeElement;
			if (!element || element === document.body) return "";
			await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {})));
			for (let shown: Element | null = element; shown && shown !== document.body; shown = shown.parentElement) {
				if (shown !== element && shown.matches('[role$="dialog"], form, main, header, nav')) break;
				const { outlineStyle, boxShadow } = getComputedStyle(shown);
				if (outlineStyle !== "none" || /\b[1-9]\d*(\.\d+)?px/.test(boxShadow)) return "";
			}
			return element.outerHTML.slice(0, 200);
		});
		expect(invisible, "focused without a visible mark").toBe("");
		if (await target.evaluate((element) => element === document.activeElement)) return;
	}
	throw new Error(`Tab never reached ${target}`);
}

test("adds and deletes a host without a mouse", async ({ page, api }) => {
	test.setTimeout(90_000);
	await deleteAllProxyHosts(api);
	await page.goto("/");
	const type = async (target: Locator, text: string) => {
		await tabTo(page, target);
		await page.keyboard.type(text);
	};
	const press = async (target: Locator, key = "Enter") => {
		await tabTo(page, target);
		await page.keyboard.press(key);
	};

	await page.getByLabel("Email address").waitFor();
	if (!(await page.getByLabel("Email address").evaluate((element) => element === document.activeElement))) {
		await tabTo(page, page.getByLabel("Email address"));
	}
	await page.keyboard.type(ADMIN.email);
	await type(page.getByLabel("Password"), ADMIN.password);
	await page.keyboard.press("Enter");

	const proxyHosts = page.getByRole("link", { name: "Proxy Hosts", exact: true });
	const hosts = page.getByRole("button", { name: "Hosts", exact: true });
	await hosts.waitFor();
	if ((await hosts.getAttribute("aria-expanded")) === "false") await press(hosts);
	await press(proxyHosts);
	await press(page.getByRole("button", { name: "Add Proxy Host" }));

	const dialog = proxyHostDialog(page);
	await type(dialog.getByLabel("Domain Names"), "keys.example.com");
	await page.keyboard.press("Enter");
	await type(dialog.getByLabel("Forward Hostname / IP / Path"), "10.0.0.9");
	await type(dialog.getByLabel("Forward Port"), "8080");
	await tabTo(page, dialog.locator("[data-slot=collapsible-trigger]").filter({ hasText: /^Additional settings/ }));
	await page.keyboard.press("Enter");
	await tabTo(page, dialog.locator("[data-slot=collapsible-trigger]").filter({ hasText: /^Custom Locations/ }));
	await page.keyboard.press("Enter");
	await press(dialog.getByRole("button", { name: "Add Location" }));
	const card = dialog.getByRole("group", { name: "Location 1", exact: true });
	await type(card.getByLabel("Path", { exact: true }), "/api");
	await type(card.getByLabel("Forward Hostname / IP / Path"), "10.0.0.6");
	await press(dialog.getByRole("button", { name: "Save" }));
	await expect(dialog).toBeHidden();
	expect((await listProxyHosts(api))[0]).toMatchObject({
		domain_names: ["keys.example.com"],
		locations: [{ path: "/api", forward_host: "10.0.0.6" }],
	});

	await press(page.getByRole("button", { name: "More actions" }));
	await page.getByRole("menuitem", { name: "Delete" }).waitFor();
	await page.keyboard.press("End");
	await page.keyboard.press("Enter");
	await press(page.getByRole("alertdialog").getByRole("button", { name: "Delete" }));
	await expect(page.getByText("Proxy Host has been deleted")).toBeVisible();
	expect(await listProxyHosts(api)).toHaveLength(0);
});
