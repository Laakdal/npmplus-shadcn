import { type FocusEvent, type MouseEvent, type PointerEvent, useEffect, useRef, useState } from "react";

export type Peek = "open" | "folding" | undefined;

const DELAY = 75;

export function useSidebarPeek(folded: boolean) {
	const [peek, setPeek] = useState<Peek>();
	const hovered = useRef(false);
	const keyboardFocused = useRef(false);
	const tapped = useRef(false);
	const swallowClick = useRef(false);
	const area = useRef<Element>(null);
	const timer = useRef<number>(undefined);

	useEffect(() => () => window.clearTimeout(timer.current), []);

	const settle = () => {
		window.clearTimeout(timer.current);
		timer.current = window.setTimeout(
			() =>
				setPeek((current) =>
					hovered.current || keyboardFocused.current || tapped.current ? "open" : current && "folding",
				),
			DELAY,
		);
	};

	const fold = () => {
		if (!tapped.current) return;
		tapped.current = false;
		settle();
	};

	useEffect(() => {
		if (!folded) return;
		const tapOutside = (event: globalThis.PointerEvent) => {
			if (!area.current?.contains(event.target as Node)) fold();
		};
		document.addEventListener("pointerdown", tapOutside);
		return () => document.removeEventListener("pointerdown", tapOutside);
	});

	const reset = () => {
		window.clearTimeout(timer.current);
		hovered.current = false;
		keyboardFocused.current = false;
		tapped.current = false;
		setPeek(undefined);
	};

	const handlers = folded
		? {
				onPointerEnter: (event: PointerEvent) => {
					if (event.pointerType === "touch") return;
					hovered.current = true;
					settle();
				},
				onPointerLeave: (event: PointerEvent) => {
					if (event.pointerType === "touch") return;
					hovered.current = false;
					settle();
				},
				onPointerDown: (event: PointerEvent) => {
					swallowClick.current = false;
					if (event.pointerType !== "touch" || peek === "open") return;
					const target = event.target as Element;
					if (!target.closest('[data-slot="collapsible-trigger"]')) return;
					area.current = event.currentTarget;
					tapped.current = true;
					swallowClick.current = true;
					settle();
				},
				onClickCapture: (event: MouseEvent) => {
					if (!swallowClick.current) return;
					swallowClick.current = false;
					event.preventDefault();
					event.stopPropagation();
				},
				onClick: (event: MouseEvent) => {
					if ((event.target as Element).closest("a")) fold();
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
