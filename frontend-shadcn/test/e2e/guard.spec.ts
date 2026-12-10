import { expect, test } from "./fixtures";

test("app loads cleanly under the NPMplus policy", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("img", { name: "NPMplus" })).toBeVisible();
	await expect.poll(() => page.evaluate(() => [...document.fonts].some((f) => f.status === "loaded"))).toBe(true);
});

test("every component type works under the policy", async ({ page }) => {
	await page.goto("/check.html");
	await page.getByRole("button", { name: "toast" }).click();
	await expect(page.getByText("Saved")).toBeVisible();
	await page.getByRole("button", { name: "menu" }).click();
	await expect(page.getByRole("menuitem", { name: "Clone" })).toBeVisible();
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "popup" }).click();
	await page.getByLabel("select").click();
	await expect(page.getByRole("option", { name: "http", exact: true })).toBeVisible();
	await page.keyboard.press("Escape");
	await page.getByLabel("combobox").fill("one");
	await expect(page.getByRole("option", { name: "one.example.com" })).toBeVisible();
	await page.keyboard.press("Escape");
	await page.getByLabel("quick search").fill("Proxy");
	await expect(page.getByRole("option", { name: "Proxy Hosts" })).toBeVisible();
	await expect(page.getByLabel("code")).toHaveValue("return 200;");
});

test("guard notices a blocked style", async ({ page, guard }) => {
	guard.expectProblems();
	await page.goto("/");
	await page.evaluate(() => {
		const style = document.createElement("style");
		style.textContent = "body{color:red}";
		document.head.append(style);
	});
	await expect.poll(() => guard.problems.join()).toContain("style-src-elem");
});
