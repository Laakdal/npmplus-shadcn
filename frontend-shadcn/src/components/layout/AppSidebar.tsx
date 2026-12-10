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
			<SidebarMenuButton {...link}>
				{item.icon && <item.icon />}
				<T id={item.label} />
			</SidebarMenuButton>
		</SidebarMenuItem>
	);
}

function SubPageItem({ item }: { item: NavItem }) {
	const link = useNavLink(item.to);
	return (
		<SidebarMenuSubItem>
			<SidebarMenuSubButton {...link}>
				<T id={item.label} />
			</SidebarMenuSubButton>
		</SidebarMenuSubItem>
	);
}

function GroupItem({ item }: { item: NavItem }) {
	return (
		<Collapsible defaultOpen render={<SidebarMenuItem />}>
			<CollapsibleTrigger render={<SidebarMenuButton />} className="group/trigger">
				{item.icon && <item.icon />}
				<T id={item.label} />
				<IconChevronRight className="ml-auto transition-transform group-data-[panel-open]/trigger:rotate-90" />
			</CollapsibleTrigger>
			<CollapsibleContent>
				<SidebarMenuSub className="mr-0 pr-0">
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
				<nav aria-label={intl.formatMessage({ id: "menu" })} className="p-2">
					<SidebarMenu>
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
