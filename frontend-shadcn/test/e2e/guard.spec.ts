import { expect, test } from "./fixtures";

test("app loads cleanly under the NPMplus policy", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("img", { name: "NPMplus" })).toBeVisible();
	await expect.poll(() => page.evaluate(() => [...document.fonts].some((f) => f.status === "loaded"))).toBe(true);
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
