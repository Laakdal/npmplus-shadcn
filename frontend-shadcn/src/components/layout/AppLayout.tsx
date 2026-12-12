import { type CSSProperties, useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { QuickSearchProvider } from "src/components/quick-search/QuickSearch";
import { SidebarProvider, SidebarTrigger } from "src/components/ui/sidebar";
import { useIsMobile } from "src/hooks/use-mobile";
import { intl } from "src/locale";
import { AppFooter } from "./AppFooter";
import { AppSidebar } from "./AppSidebar";
import { Brand } from "./Brand";
import { LanguageMenu } from "./LanguageMenu";
import { ThemeButton } from "./ThemeButton";
import { UserMenu } from "./UserMenu";
import { useSidebarPeek } from "./useSidebarPeek";

const STORAGE_KEY = "npmplus-sidebar";

const readOpen = () => localStorage.getItem(STORAGE_KEY) !== "collapsed";

const SIDEBAR_SIZES = { "--sidebar-width": "260px", "--sidebar-width-icon": "56px" } as CSSProperties;

// Ctrl+B is Firefox's bookmarks sidebar and moves the cursor back on a Mac, so shadcn's shortcut must not see it.
const hideShortcutFromSidebar = (event: KeyboardEvent) => {
	if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") event.stopImmediatePropagation();
};

export function AppLayout() {
	const [open, setOpen] = useState(readOpen);
	const isMobile = useIsMobile();
	const { peek, handlers, reset } = useSidebarPeek(!open && !isMobile);

	useEffect(() => {
		window.addEventListener("keydown", hideShortcutFromSidebar, true);
		return () => window.removeEventListener("keydown", hideShortcutFromSidebar, true);
	}, []);

	// The button flips the pinned choice, so while the rail peeks it pins it open, as on Cloudflare.
	const toggle = () => {
		reset();
		setOpen(!open);
		localStorage.setItem(STORAGE_KEY, open ? "collapsed" : "open");
	};

	return (
		<SidebarProvider open={open || peek === "open"} onOpenChange={toggle} style={SIDEBAR_SIZES}>
			<QuickSearchProvider>
				<AppSidebar pinned={open} peek={peek} peekHandlers={handlers} />
				<div className="flex min-w-0 flex-1 flex-col">
					<header className="sticky top-0 z-10 flex h-(--header-height) shrink-0 items-center gap-1 border-b bg-background px-4 md:px-6">
						<SidebarTrigger className="-ml-1 md:hidden" aria-label={intl.formatMessage({ id: "menu" })} />
						<Brand className="md:hidden" />
						<div className="ml-auto flex items-center gap-1">
							<LanguageMenu />
							<ThemeButton />
							<UserMenu />
						</div>
					</header>
					<main className="w-full flex-1 px-4 py-6 md:px-8 md:pt-8">
						<Outlet />
					</main>
					<AppFooter />
				</div>
			</QuickSearchProvider>
		</SidebarProvider>
	);
}
