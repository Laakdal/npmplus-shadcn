import { expect, test } from "./fixtures";

declare global {
	interface Window {
		darkWhenBodyStarts?: boolean;
	}
}

for (const theme of ["light", "dark"] as const) {
	test(`${theme}: the first paint already has the saved theme`, async ({ page }) => {
		await page.addInitScript((saved) => {
			localStorage.setItem("npmplus-theme", saved);
			new MutationObserver((_, observer) => {
				if (!document.body) return;
				window.darkWhenBodyStarts = document.documentElement.classList.contains("dark");
				observer.disconnect();
			}).observe(document, { childList: true, subtree: true });
		}, theme);
		await page.goto("/");
		await expect(page.getByRole("button", { name: "Theme" })).toBeVisible();
		expect(await page.evaluate(() => window.darkWhenBodyStarts)).toBe(theme === "dark");
		await expect(page.locator("html")).toHaveClass(theme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b)/);
	});
}
