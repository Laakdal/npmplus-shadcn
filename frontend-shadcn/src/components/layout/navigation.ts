import {
	type Icon,
	IconBook,
	IconHome,
	IconLock,
	IconServer,
	IconSettings,
	IconShield,
	IconUser,
} from "@tabler/icons-react";
import {
	ACCESS_LISTS,
	ADMIN,
	CERTIFICATES,
	DEAD_HOSTS,
	PROXY_HOSTS,
	REDIRECTION_HOSTS,
	type Section,
	STREAMS,
} from "src/modules/Permissions";

export type NavItem = {
	/** Locale key */
	label: string;
	icon?: Icon;
	to?: string;
	section?: Section;
	items?: NavItem[];
};

export const navigation: NavItem[] = [
	{ label: "dashboard", icon: IconHome, to: "/" },
	{
		label: "hosts",
		icon: IconServer,
		items: [
			{ label: "proxy-hosts", to: "/nginx/proxy", section: PROXY_HOSTS },
			{ label: "redirection-hosts", to: "/nginx/redirection", section: REDIRECTION_HOSTS },
			{ label: "streams", to: "/nginx/stream", section: STREAMS },
			{ label: "dead-hosts", to: "/nginx/404", section: DEAD_HOSTS },
		],
	},
	{ label: "access-lists", icon: IconLock, to: "/access", section: ACCESS_LISTS },
	{ label: "certificates", icon: IconShield, to: "/certificates", section: CERTIFICATES },
	{ label: "users", icon: IconUser, to: "/users", section: ADMIN },
	{ label: "auditlogs", icon: IconBook, to: "/audit-log", section: ADMIN },
	{ label: "settings", icon: IconSettings, to: "/settings", section: ADMIN },
];
