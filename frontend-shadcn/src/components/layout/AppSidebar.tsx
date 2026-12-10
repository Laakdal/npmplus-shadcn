import { IconChevronRight } from "@tabler/icons-react";
import { NavLink, useMatch } from "react-router-dom";
import { HasPermission } from "src/components/HasPermission";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "src/components/ui/collapsible";
import {
	Sidebar,
	SidebarContent,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
	useSidebar,
} from "src/components/ui/sidebar";
import { intl, T } from "src/locale";
import { VIEW } from "src/modules/Permissions";
import { Brand } from "./Brand";
import { type NavItem, navigation } from "./navigation";

// Measured from Cloudflare's menu: rows are 34px high and 1px apart, and submenu text lines up with the text above.
// Names too long for one line, as in some languages, wrap instead of being cut off.
const row = "h-auto min-h-8.5 gap-3 px-3 py-1.5 [&>span:last-child]:whitespace-normal";
const icon = "text-sidebar-foreground/50";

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
				<T id={item.label} />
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
				<T id={item.label} />
				<IconChevronRight className="ml-auto text-sidebar-foreground/50 transition-transform group-hover/trigger:text-sidebar-foreground group-data-[panel-open]/trigger:rotate-90" />
			</CollapsibleTrigger>
			<CollapsibleContent>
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

export function AppSidebar() {
	const { setOpenMobile } = useSidebar();
	return (
		<Sidebar>
			<SidebarHeader className="h-14 justify-center border-b px-4">
				<Brand onClick={() => setOpenMobile(false)} />
			</SidebarHeader>
			<SidebarContent>
				<nav aria-label={intl.formatMessage({ id: "menu" })} className="px-4 py-2">
					<SidebarMenu className="gap-px">
						{navigation.map((item) => (
							<HasPermission key={item.label} section={item.section} permission={VIEW} hideError>
								{item.items ? <GroupItem item={item} /> : <PageItem item={item} />}
							</HasPermission>
						))}
					</SidebarMenu>
				</nav>
			</SidebarContent>
		</Sidebar>
	);
}
