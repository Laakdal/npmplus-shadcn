import { IconChevronRight } from "@tabler/icons-react";
import { NavLink, useLocation, useMatch } from "react-router-dom";
import { HasPermission } from "src/components/HasPermission";
import { QuickSearchTrigger } from "src/components/quick-search/QuickSearch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "src/components/ui/collapsible";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "src/components/ui/dropdown-menu";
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
			<SidebarMenuButton {...link} className={row} tooltip={intl.formatMessage({ id: item.label })}>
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

function CollapsedGroupItem({ item }: { item: NavItem }) {
	const { pathname } = useLocation();
	const isActive = item.items?.some((child) => child.to === pathname);
	return (
		<SidebarMenuItem>
			<DropdownMenu>
				<DropdownMenuTrigger render={<SidebarMenuButton isActive={isActive} />} className={row}>
					{item.icon && <item.icon className={icon} />}
					<span className={label}>
						<T id={item.label} />
					</span>
				</DropdownMenuTrigger>
				<DropdownMenuContent side="right" align="start" sideOffset={12} className="w-auto min-w-44">
					{item.items?.map((child) => (
						<HasPermission key={child.label} section={child.section} permission={VIEW} hideError>
							<DropdownMenuItem render={<NavLink to={child.to ?? "/"} />}>
								<T id={child.label} />
							</DropdownMenuItem>
						</HasPermission>
					))}
				</DropdownMenuContent>
			</DropdownMenu>
		</SidebarMenuItem>
	);
}

function GroupItem({ item }: { item: NavItem }) {
	const { state, isMobile } = useSidebar();
	if (state === "collapsed" && !isMobile) return <CollapsedGroupItem item={item} />;
	return (
		<Collapsible defaultOpen render={<SidebarMenuItem />}>
			<CollapsibleTrigger render={<SidebarMenuButton />} className={`group/trigger ${row}`}>
				{item.icon && <item.icon className={icon} />}
				<T id={item.label} />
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

function CollapseButton() {
	const { state } = useSidebar();
	const name = intl.formatMessage({ id: state === "collapsed" ? "sidebar.expand" : "sidebar.collapse" });
	return (
		<SidebarTrigger
			aria-label={name}
			className="size-8.5 rounded-lg text-muted-foreground hover:bg-sidebar-accent [&_svg]:size-4.5"
		/>
	);
}

export function AppSidebar() {
	const { setOpenMobile, isMobile } = useSidebar();
	return (
		<Sidebar collapsible="icon">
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
					<CollapseButton />
				</SidebarFooter>
			)}
		</Sidebar>
	);
}
