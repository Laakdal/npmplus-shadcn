import { Autocomplete } from "@base-ui/react/autocomplete";
import { IconArrowRight, IconSearch } from "@tabler/icons-react";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "src/components/ui/dialog";
import { useSidebar } from "src/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "src/components/ui/tooltip";
import { intl, T } from "src/locale";
import { groupItems, type QuickSearchItem, useQuickSearchItems } from "./useQuickSearchItems";

const triggerClass =
	"flex h-8 w-full items-center gap-2 rounded-lg bg-card px-3 text-[13px] tracking-[-0.01em] text-sidebar-foreground shadow-xs ring-1 ring-sidebar-border outline-none transition-[background-color,box-shadow] duration-250 hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring motion-reduce:transition-none group-data-[collapsible=icon]:size-8.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:shadow-none group-data-[collapsible=icon]:ring-transparent group-data-[collapsible=icon]:hover:bg-sidebar-accent group-data-[collapsible=icon]:focus-visible:ring-sidebar-ring";
const popupClass =
	"top-[10vh] w-full max-w-[calc(100%-2rem)] translate-y-0 gap-0 overflow-hidden rounded-lg p-0 ring-border sm:max-w-168";
const inputRowClass = "flex h-[47px] items-center gap-3 border-b border-divider px-4";
const inputClass = "w-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground";
const listClass = "max-h-[min(457px,60vh)] overflow-y-auto p-2 empty:hidden";
const groupClass = "not-first:mt-3";
const headingClass = "px-2 pt-1 pb-1.5 text-xs font-semibold text-muted-foreground";
const itemClass =
	"group/item mt-0.5 flex cursor-default items-center gap-3 rounded-lg px-2 py-1.5 text-sm leading-6 outline-none data-highlighted:bg-menu-highlight";
const keyClass =
	"inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-menu-highlight px-1 font-sans text-xs font-medium text-muted-foreground";

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

const otherPopup = '[data-slot="dialog-content"]:not([data-quick-search]), [data-slot="alert-dialog-content"]';

const OpenQuickSearch = createContext<() => void>(() => {});

const matches = (item: QuickSearchItem, query: string) =>
	item.searchText.toLowerCase().includes(query.trim().toLowerCase());

export function QuickSearchTrigger() {
	const open = useContext(OpenQuickSearch);
	const { setOpenMobile, state, isMobile } = useSidebar();
	const label = intl.formatMessage({ id: "quick-search" });
	const button = (
		<button
			type="button"
			aria-label={label}
			className={triggerClass}
			onClick={() => {
				setOpenMobile(false);
				open();
			}}
		>
			<IconSearch className="size-4 shrink-0 text-muted-foreground" />
			<span className="truncate group-data-[collapsible=icon]:hidden">{label}</span>
			<kbd
				aria-hidden
				className="ml-auto font-sans text-xs text-muted-foreground group-data-[collapsible=icon]:hidden"
			>
				{isMac ? "⌘K" : "Ctrl K"}
			</kbd>
		</button>
	);
	return (
		<Tooltip>
			<TooltipTrigger render={button} />
			<TooltipContent side="right" hidden={state !== "collapsed" || isMobile}>
				{label}
			</TooltipContent>
		</Tooltip>
	);
}

function Results({ items, onChoose }: { items: QuickSearchItem[]; onChoose: (item: QuickSearchItem) => void }) {
	const groups = useMemo(() => groupItems(items), [items]);
	return (
		<Autocomplete.Root
			inline
			open
			items={groups}
			filter={matches}
			autoHighlight="always"
			itemToStringValue={(i) => i.label}
		>
			<div className={inputRowClass}>
				<IconSearch className="size-4 shrink-0 text-muted-foreground" />
				<Autocomplete.Input
					autoComplete="off"
					aria-label={intl.formatMessage({ id: "quick-search" })}
					placeholder={intl.formatMessage({ id: "quick-search" })}
					className={inputClass}
				/>
				<kbd aria-hidden className={keyClass}>
					Esc
				</kbd>
			</div>
			<Autocomplete.Empty className="px-4 py-6 text-center text-sm text-muted-foreground empty:hidden">
				<T id="empty-search" />
			</Autocomplete.Empty>
			<Autocomplete.List className={listClass}>
				{(group: { value: string; items: QuickSearchItem[] }) => (
					<Autocomplete.Group key={group.value} items={group.items} className={groupClass}>
						<Autocomplete.GroupLabel className={headingClass}>
							{intl.formatMessage({ id: group.value })}
						</Autocomplete.GroupLabel>
						<Autocomplete.Collection>
							{(item: QuickSearchItem) => (
								<Autocomplete.Item
									key={item.key}
									value={item}
									className={itemClass}
									onClick={() => onChoose(item)}
								>
									{item.icon && <item.icon className="size-4 shrink-0 text-muted-foreground" />}
									<span className="min-w-0 break-all">
										{item.label}
										{item.detail && (
											<span className="text-muted-foreground">
												{" — "}
												<span className="text-[13px]">{item.detail}</span>
											</span>
										)}
									</span>
									<IconArrowRight className="ml-auto hidden size-4 shrink-0 text-muted-foreground group-data-highlighted/item:block" />
								</Autocomplete.Item>
							)}
						</Autocomplete.Collection>
					</Autocomplete.Group>
				)}
			</Autocomplete.List>
			<div
				aria-hidden
				className="hidden items-center gap-3 bg-background px-4 py-3 text-xs text-muted-foreground sm:flex"
			>
				<span className="flex items-center gap-1">
					<kbd className={keyClass}>↑</kbd>
					<kbd className={keyClass}>↓</kbd>
					<T id="quick-search.navigate" />
				</span>
				<span className="flex items-center gap-1">
					<kbd className={keyClass}>↵</kbd>
					<T id="quick-search.select" />
				</span>
			</div>
		</Autocomplete.Root>
	);
}

export function QuickSearchProvider({ children }: { children: ReactNode }) {
	const [open, setOpen] = useState(false);
	const items = useQuickSearchItems(open);
	const chosen = useRef<QuickSearchItem>(null);
	const show = useCallback(() => setOpen(true), []);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (!(event.ctrlKey || event.metaKey) || event.key?.toLowerCase() !== "k") return;
			event.preventDefault();
			if (!document.querySelector(otherPopup)) setOpen(true);
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);

	return (
		<OpenQuickSearch.Provider value={show}>
			{children}
			<Dialog
				open={open}
				onOpenChange={setOpen}
				onOpenChangeComplete={(isOpen) => {
					if (isOpen) return;
					const item = chosen.current;
					chosen.current = null;
					item?.select();
				}}
			>
				<DialogContent data-quick-search showCloseButton={false} className={popupClass}>
					<DialogTitle className="sr-only">
						<T id="quick-search" />
					</DialogTitle>
					<Results
						items={items}
						onChoose={(item) => {
							chosen.current = item;
							setOpen(false);
						}}
					/>
				</DialogContent>
			</Dialog>
		</OpenQuickSearch.Provider>
	);
}
