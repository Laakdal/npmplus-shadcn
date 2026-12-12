import type { CSSProperties } from "react";
import { Outlet } from "react-router-dom";
import { QuickSearchProvider } from "src/components/quick-search/QuickSearch";
import { SidebarProvider, SidebarTrigger } from "src/components/ui/sidebar";
import { intl } from "src/locale";
import { AppFooter } from "./AppFooter";
import { AppSidebar } from "./AppSidebar";
import { Brand } from "./Brand";
import { LanguageMenu } from "./LanguageMenu";
import { ThemeButton } from "./ThemeButton";
import { UserMenu } from "./UserMenu";

// Desktop has no button to bring the sidebar back, so shadcn's Ctrl+B must not hide it.
const keepOpen = () => {};

export function AppLayout() {
	return (
		<SidebarProvider open onOpenChange={keepOpen} style={{ "--sidebar-width": "260px" } as CSSProperties}>
			<QuickSearchProvider>
				<AppSidebar />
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
