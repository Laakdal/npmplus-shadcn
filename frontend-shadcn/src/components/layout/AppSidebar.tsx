import { IconChevronRight } from "@tabler/icons-react";
import { NavLink, useMatch } from "react-router-dom";
import { HasPermission } from "src/components/HasPermission";
import { QuickSearchTrigger } from "src/components/quick-search/QuickSearch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "src/components/ui/collapsible";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
	SidebarTrigger,
	useSidebar,
} from "src/components/ui/sidebar";
import { intl, T } from "src/locale";
import { VIEW } from "src/modules/Permissions";
import { Brand } from "./Brand";
import { type NavItem, navigation } from "./navigation";
import type { Peek, useSidebarPeek } from "./useSidebarPeek";

// Names too long for one line, as in some languages, wrap instead of being cut off.
const row =
	"h-auto min-h-8.5 gap-2.5 rounded-lg px-3 py-1.5 text-[13px] font-medium tracking-tight transition-[padding] duration-250 motion-reduce:transition-none group-data-[collapsible=icon]:size-8.5! group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:pl-[9px]! [&>span:last-child]:whitespace-normal";
const icon = "text-sidebar-foreground/50";
const label = "group-data-[collapsible=icon]:sr-only";

function useNavLink(to = "/") {
	const { setOpenMobile } = useSidebar();
	const end = to === "/";
	return {
		isActive: useMatch({ path: to, end }) !== null,
		render: <NavLink to={to} end={end} onClick={() => setOpenMobile(false)} />,
	};
}

function PageItem({ item }: { item: NavItem }) {
	const link = useNavLink(item.to);
	return (
		<SidebarMenuItem>
			<SidebarMenuButton {...link} className={row}>
				{item.icon && <item.icon className={icon} />}
				<span className={label}>
					<T id={item.label} />
				</span>
			</SidebarMenuButton>
		</SidebarMenuItem>
	);
}

function SubPageItem({ item }: { item: NavItem }) {
	const link = useNavLink(item.to);
	return (
		<SidebarMenuSubItem>
			<SidebarMenuSubButton {...link} className={row}>
				<T id={item.label} />
			</SidebarMenuSubButton>
		</SidebarMenuSubItem>
	);
}

function GroupItem({ item }: { item: NavItem }) {
	return (
		<Collapsible defaultOpen render={<SidebarMenuItem />}>
			<CollapsibleTrigger render={<SidebarMenuButton />} className={`group/trigger ${row}`}>
				{item.icon && <item.icon className={icon} />}
				<span className={label}>
					<T id={item.label} />
				</span>
				<IconChevronRight className="ml-auto size-3! text-sidebar-foreground/40 transition-transform duration-200 group-hover/trigger:text-sidebar-foreground group-data-[panel-open]/trigger:rotate-90" />
			</CollapsibleTrigger>
			<CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-250 ease-[cubic-bezier(0.77,0,0.175,1)] data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
				<SidebarMenuSub className="mt-px mr-0 ml-4.5 gap-px py-0 pr-0 pl-2.25">
					{item.items?.map((child) => (
						<HasPermission key={child.label} section={child.section} permission={VIEW} hideError>
							<SubPageItem item={child} />
						</HasPermission>
					))}
				</SidebarMenuSub>
			</CollapsibleContent>
		</Collapsible>
	);
}

function CollapseButton({ pinned }: { pinned: boolean }) {
	const name = intl.formatMessage({ id: pinned ? "sidebar.collapse" : "sidebar.expand" });
	return (
		<SidebarTrigger
			aria-label={name}
			className="size-8.5 rounded-lg text-muted-foreground hover:bg-sidebar-accent [&_svg]:size-4.5"
		/>
	);
}

interface Props {
	pinned: boolean;
	peek: Peek;
	peekHandlers: ReturnType<typeof useSidebarPeek>["handlers"];
}
export function AppSidebar({ pinned, peek, peekHandlers }: Props) {
	const { setOpenMobile, isMobile } = useSidebar();
	return (
		<Sidebar collapsible="icon" data-peek={peek} {...peekHandlers}>
			<SidebarHeader className="h-(--header-height) justify-center border-b px-4 transition-[padding] duration-250 motion-reduce:transition-none group-data-[collapsible=icon]:px-[13.5px]">
				<Brand onClick={() => setOpenMobile(false)} />
			</SidebarHeader>
			<SidebarContent>
				<div className="px-4 pt-[13px] transition-[padding] duration-250 motion-reduce:transition-none group-data-[collapsible=icon]:px-[11px]">
					<QuickSearchTrigger />
				</div>
				<nav
					aria-label={intl.formatMessage({ id: "menu" })}
					className="px-3.5 pt-3 pb-2 transition-[padding] duration-250 motion-reduce:transition-none group-data-[collapsible=icon]:px-[11px]"
				>
					<SidebarMenu className="gap-px">
						{navigation.map((item) => (
							<HasPermission key={item.label} section={item.section} permission={VIEW} hideError>
								{item.items ? <GroupItem item={item} /> : <PageItem item={item} />}
							</HasPermission>
						))}
					</SidebarMenu>
				</nav>
			</SidebarContent>
			{!isMobile && (
				<SidebarFooter className="h-12 flex-row items-center gap-0 border-t border-sidebar-border p-0 px-4 group-data-[collapsible=icon]:px-[11px]">
					<CollapseButton pinned={pinned} />
				</SidebarFooter>
			)}
		</Sidebar>
	);
}
