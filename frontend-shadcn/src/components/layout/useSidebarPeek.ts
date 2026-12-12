import { type FocusEvent, type PointerEvent, useEffect, useRef, useState } from "react";

export type Peek = "open" | "folding" | undefined;

const DELAY = 75;

export function useSidebarPeek(folded: boolean) {
	const [peek, setPeek] = useState<Peek>();
	const hovered = useRef(false);
	const keyboardFocused = useRef(false);
	const timer = useRef<number>(undefined);

	useEffect(() => () => window.clearTimeout(timer.current), []);

	const settle = () => {
		window.clearTimeout(timer.current);
		timer.current = window.setTimeout(
			() => setPeek((current) => (hovered.current || keyboardFocused.current ? "open" : current && "folding")),
			DELAY,
		);
	};

	const reset = () => {
		window.clearTimeout(timer.current);
		hovered.current = false;
		keyboardFocused.current = false;
		setPeek(undefined);
	};

	const handlers = folded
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
				onFocus: (event: FocusEvent) => {
					keyboardFocused.current = event.target.matches(":focus-visible");
					settle();
				},
				onBlur: (event: FocusEvent) => {
					if (event.currentTarget.contains(event.relatedTarget)) return;
					keyboardFocused.current = false;
					settle();
				},
			}
		: {};

	return { peek: folded ? peek : undefined, handlers, reset };
}
