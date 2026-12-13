import type { Page } from "@playwright/test";

export interface FocusProblem {
	element: string;
	problem: string;
	contrast?: number;
}

type Look = Record<string, string>;

interface Stop {
	element: string;
	hidden: string;
	look: Look;
	backdrop: string;
}

const settle = (page: Page) =>
	page.evaluate(async () => {
		await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {})));
		await new Promise(requestAnimationFrame);
	});

function inspect({ mark, within }: { mark: boolean; within?: string }) {
	const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
	const rgba = (value: string) =>
		value.replace(/(?:rgba?|oklab|oklch|lab|lch|hsla?|color)\([^()]*\)/g, (color) => {
			if (!canvas) return color;
			canvas.clearRect(0, 0, 1, 1);
			canvas.fillStyle = color;
			canvas.fillRect(0, 0, 1, 1);
			const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
			return `rgba(${r}, ${g}, ${b}, ${Math.round((a / 255) * 100) / 100})`;
		});
	const look = (element: Element) => {
		const result: Record<string, string> = {};
		for (const [target, prefix] of [
			[element, ""],
			[element.parentElement, "parent "],
			[element.parentElement?.parentElement ?? null, "grandparent "],
		] as const) {
			if (!target) continue;
			const s = getComputedStyle(target);
			result[`${prefix}outline`] =
				s.outlineStyle === "none" ? "none" : rgba(`${s.outlineWidth} ${s.outlineColor}`);
			result[`${prefix}shadow`] = rgba(s.boxShadow);
			result[`${prefix}border`] = s.borderWidth === "0px" ? "none" : rgba(s.borderColor);
			result[`${prefix}background`] = rgba(s.backgroundColor);
			result[`${prefix}decoration`] = s.textDecorationLine === "none" ? "none" : rgba(`underline ${s.color}`);
		}
		return result;
	};
	if (!mark) {
		const element = document.querySelector("[data-focus-walk]");
		if (!element) return null;
		element.removeAttribute("data-focus-walk");
		return { look: look(element) };
	}
	const element = document.activeElement as HTMLElement | null;
	if (!element || element === document.body || element.hasAttribute("data-base-ui-focus-guard")) return null;
	const text = (element.getAttribute("aria-label") ?? element.textContent ?? "").trim().replace(/\s+/g, " ");
	const role = element.getAttribute("role");
	const label = `${element.tagName.toLowerCase()}${role ? `[role=${role}]` : ""} "${(text || element.getAttribute("placeholder") || element.id).slice(0, 50)}"`;
	const rect = element.getBoundingClientRect();
	let hidden = "";
	if (rect.width < 1 || rect.height < 1) hidden = "has no size";
	else if (rect.bottom <= 0 || rect.right <= 0 || rect.top >= innerHeight || rect.left >= innerWidth)
		hidden = "is off screen";
	else if (getComputedStyle(element).visibility === "hidden") hidden = "is invisible";
	else if (element.closest("[inert], [aria-hidden=true], [hidden]")) hidden = "is inside a hidden part";
	else
		for (let shown: Element | null = element; shown; shown = shown.parentElement)
			if (Number(getComputedStyle(shown).opacity) < 0.1) hidden = "is transparent";
	const layers: number[][] = [];
	for (let behind = element.parentElement; behind; behind = behind.parentElement) {
		const layer = (rgba(getComputedStyle(behind).backgroundColor).match(/[\d.]+/g) ?? []).map(Number);
		if (layer[3] > 0) layers.push(layer);
		if (layer[3] === 1) break;
	}
	let painted = [255, 255, 255];
	for (const [r, g, b, a] of layers.reverse())
		painted = [r * a + painted[0] * (1 - a), g * a + painted[1] * (1 - a), b * a + painted[2] * (1 - a)];
	const backdrop = `rgba(${painted.join(", ")}, 1)`;
	if (within && !element.closest(within)) hidden = "is outside the popup";
	element.setAttribute("data-focus-walk", "");
	return { element: label, hidden, look: look(element), backdrop };
}

type Rgba = [number, number, number, number];

const colors = (value: string): Rgba[] =>
	[...value.matchAll(/rgba?\(([^)]+)\)/g)].map((match) => {
		const [r, g, b, a = "1"] = match[1].split(/[\s,/]+/).filter(Boolean);
		return [Number(r), Number(g), Number(b), Number(a)];
	});

const over = ([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba => [
	r * a + br * (1 - a),
	g * a + bg * (1 - a),
	b * a + bb * (1 - a),
	1,
];

const luminance = ([r, g, b]: Rgba) => {
	const [lr, lg, lb] = [r, g, b].map((c) => {
		const v = c / 255;
		return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

export const contrast = (a: Rgba, b: Rgba) => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
};

/** The strongest contrast any changed colour has against what was there before focus. */
function focusContrast(focused: Look, rest: Look, backdrop: string): number {
	const behind = colors(backdrop)[0] ?? [0, 0, 0, 1];
	let best = 0;
	for (const key of Object.keys(focused)) {
		if (focused[key] === rest[key]) continue;
		const restColor = key.endsWith("background") ? colors(rest[key])[0] : undefined;
		const base = restColor ? over(restColor, behind) : behind;
		for (const color of colors(focused[key])) best = Math.max(best, contrast(over(color, behind), base));
	}
	return best;
}

/** Presses Tab from where focus is until it comes back round, and lists stops that show no change, a faint change, or can't be seen. */
export async function walkTabOrder(
	page: Page,
	{ presses = 80, within }: { presses?: number; within?: string } = {},
): Promise<{ order: string[]; problems: FocusProblem[] }> {
	const order: string[] = [];
	const problems: FocusProblem[] = [];
	let previous: Stop | null = null;
	for (let press = 0; press < presses; press++) {
		await page.keyboard.press("Tab");
		await settle(page);
		if (previous) {
			const rest = (await page.evaluate(inspect, { mark: false }))?.look;
			if (rest) {
				const strength = focusContrast(previous.look, rest, previous.backdrop);
				if (strength === 0) problems.push({ element: previous.element, problem: "shows no focus" });
				else if (strength < 3)
					problems.push({
						element: previous.element,
						problem: `focus is faint (${strength.toFixed(2)}:1)`,
						contrast: strength,
					});
			}
		}
		const stop = (await page.evaluate(inspect, { mark: true, within })) as Stop | null;
		previous = stop;
		if (!stop) continue;
		if (order.length > 2 && stop.element === order[0]) break;
		order.push(stop.element);
		if (stop.hidden) problems.push({ element: stop.element, problem: stop.hidden });
	}
	return { order, problems };
}
