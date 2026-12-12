import { type FocusEvent, type PointerEvent, useEffect, useRef, useState } from "react";

/** "shut" means it folded back after a peek, so the panel keeps its slide; a click on the button snaps instead. */
export type Peek = "open" | "shut" | undefined;

const DELAY = 75;

/** Widens the folded rail over the page while the mouse is on it or keyboard focus is in it, like Cloudflare. */
export function useSidebarPeek(enabled: boolean) {
	const [peek, setPeek] = useState<Peek>();
	const hovered = useRef(false);
	const focused = useRef(false);
	const timer = useRef<number>(undefined);

	useEffect(() => () => window.clearTimeout(timer.current), []);

	const settle = () => {
		window.clearTimeout(timer.current);
		timer.current = window.setTimeout(
			() => setPeek((current) => (hovered.current || focused.current ? "open" : current && "shut")),
			DELAY,
		);
	};

	const reset = () => {
		window.clearTimeout(timer.current);
		hovered.current = false;
		focused.current = false;
		setPeek(undefined);
	};

	// Only events that happen while folded count, so the pointer and focus left on the button by a click don't peek.
	const handlers = enabled
		? {
				onPointerEnter: (event: PointerEvent) => {
					if (event.pointerType === "touch") return;
					hovered.current = true;
					settle();
				},
				onPointerLeave: () => {
					hovered.current = false;
					settle();
				},
				// A mouse click also focuses, and that must not hold the rail open after the pointer leaves.
				onFocus: (event: FocusEvent) => {
					focused.current = event.target.matches(":focus-visible");
					settle();
				},
				onBlur: (event: FocusEvent) => {
					if (event.currentTarget.contains(event.relatedTarget)) return;
					focused.current = false;
					settle();
				},
			}
		: {};

	return { peek: enabled ? peek : undefined, handlers, reset };
}
