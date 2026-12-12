import { type Icon, IconLock, IconPlus, IconServer, IconUser } from "@tabler/icons-react";
import { type NavigateFunction, useNavigate } from "react-router-dom";
import type { AccessList, DeadHost, ProxyHost, RedirectionHost, Stream, User } from "src/api/backend";
import { type NavItem, navigation } from "src/components/layout/navigation";
import { showAccessListDialog } from "src/dialogs/access-list/AccessListDialog";
import { showDeadHostDialog } from "src/dialogs/dead-host/DeadHostDialog";
import { showProxyHostDialog } from "src/dialogs/proxy-host/ProxyHostDialog";
import { showRedirectionHostDialog } from "src/dialogs/redirection-host/RedirectionHostDialog";
import { showStreamDialog } from "src/dialogs/stream/StreamDialog";
import { showUserDialog } from "src/dialogs/user/UserDialog";
import {
	useAccessLists,
	useDeadHosts,
	useProxyHosts,
	useRedirectionHosts,
	useStreams,
	useUser,
	useUsers,
} from "src/hooks";
import { intl } from "src/locale";
import {
	ACCESS_LISTS,
	ADMIN,
	DEAD_HOSTS,
	hasPermission,
	MANAGE,
	PROXY_HOSTS,
	REDIRECTION_HOSTS,
	type Section,
	STREAMS,
	VIEW,
} from "src/modules/Permissions";
import { destination } from "src/modules/ProxyHost";
import { streamDestination, streamName } from "src/modules/Stream";

export type QuickSearchItem = {
	key: string;
	groupMessageId: string;
	label: string;
	detail?: string;
	searchText: string;
	icon?: Icon;
	select: () => void;
};

export type QuickSearchGroup = { value: string; items: QuickSearchItem[] };

type Can = (section: Section | undefined, permission: typeof VIEW | typeof MANAGE) => boolean;

const proxyHostItem = (host: ProxyHost, navigate: NavigateFunction): QuickSearchItem => ({
	key: `proxy-host-${host.id}`,
	groupMessageId: "proxy-hosts",
	label: host.domainNames.join(", "),
	detail: destination(host),
	searchText: [...host.domainNames, destination(host)].join(" "),
	icon: IconServer,
	select: () => {
		navigate("/nginx/proxy");
		showProxyHostDialog(host.id);
	},
});

const redirectionHostItem = (host: RedirectionHost, navigate: NavigateFunction): QuickSearchItem => ({
	key: `redirection-host-${host.id}`,
	groupMessageId: "redirection-hosts",
	label: host.domainNames.join(", "),
	detail: host.forwardDomainName,
	searchText: [...host.domainNames, host.forwardDomainName].join(" "),
	icon: IconServer,
	select: () => {
		navigate("/nginx/redirection");
		showRedirectionHostDialog(host.id);
	},
});

const deadHostItem = (host: DeadHost, navigate: NavigateFunction): QuickSearchItem => ({
	key: `dead-host-${host.id}`,
	groupMessageId: "dead-hosts",
	label: host.domainNames.join(", "),
	searchText: host.domainNames.join(" "),
	icon: IconServer,
	select: () => {
		navigate("/nginx/404");
		showDeadHostDialog(host.id);
	},
});

const accessListItem = (list: AccessList, navigate: NavigateFunction): QuickSearchItem => ({
	key: `access-list-${list.id}`,
	groupMessageId: "access-lists",
	label: list.name,
	searchText: list.name,
	icon: IconLock,
	select: () => {
		navigate("/access");
		if (list.id) showAccessListDialog(list.id);
	},
});

const streamItem = (stream: Stream, navigate: NavigateFunction): QuickSearchItem => ({
	key: `stream-${stream.id}`,
	groupMessageId: "streams",
	label: streamName(stream),
	detail: streamDestination(stream),
	searchText: [streamName(stream), streamDestination(stream)].join(" "),
	icon: IconServer,
	select: () => {
		navigate("/nginx/stream");
		showStreamDialog(stream.id);
	},
});

const userItem = (user: User, navigate: NavigateFunction): QuickSearchItem => ({
	key: `user-${user.id}`,
	groupMessageId: "users",
	label: user.name,
	detail: user.email,
	searchText: [user.name, user.nickname, user.email].join(" "),
	icon: IconUser,
	select: () => {
		navigate("/users");
		showUserDialog(user.id);
	},
});

const pageEntries = (items: NavItem[], icon?: Icon): { item: NavItem; icon?: Icon }[] =>
	items.flatMap((item) => [
		...(item.to ? [{ item, icon: item.icon ?? icon }] : []),
		...pageEntries(item.items ?? [], item.icon),
	]);

const pages = pageEntries(navigation);

function pageItems(can: Can, navigate: NavigateFunction): QuickSearchItem[] {
	return pages
		.filter(({ item }) => can(item.section, VIEW))
		.map(({ item, icon }) => {
			const label = intl.formatMessage({ id: item.label });
			return {
				key: `page-${item.to}`,
				groupMessageId: "quick-search.pages",
				label,
				searchText: label,
				icon,
				select: () => navigate(item.to ?? "/"),
			};
		});
}

function actionItems(can: Can, navigate: NavigateFunction): QuickSearchItem[] {
	if (!can(PROXY_HOSTS, MANAGE)) return [];
	const label = intl.formatMessage({ id: "object.add" }, { object: intl.formatMessage({ id: "proxy-host" }) });
	return [
		{
			key: "action-add-proxy-host",
			groupMessageId: "quick-search.actions",
			label,
			searchText: label,
			icon: IconPlus,
			select: () => {
				navigate("/nginx/proxy");
				showProxyHostDialog("new");
			},
		},
	];
}

export function useQuickSearchItems(open: boolean): QuickSearchItem[] {
	const navigate = useNavigate();
	const { data: user } = useUser("me");
	const can: Can = (section, permission) =>
		!section || hasPermission(section, permission, user?.permissions, user?.roles);
	const { data: hosts = [] } = useProxyHosts(undefined, { enabled: open && can(PROXY_HOSTS, VIEW) });
	const { data: redirections = [] } = useRedirectionHosts(undefined, {
		enabled: open && can(REDIRECTION_HOSTS, VIEW),
	});
	const { data: deadHosts = [] } = useDeadHosts(undefined, { enabled: open && can(DEAD_HOSTS, VIEW) });
	const { data: accessLists = [] } = useAccessLists(undefined, { enabled: open && can(ACCESS_LISTS, VIEW) });
	const { data: streams = [] } = useStreams(undefined, { enabled: open && can(STREAMS, VIEW) });
	const { data: users = [] } = useUsers(undefined, { enabled: open && can(ADMIN, VIEW) });
	return [
		...pageItems(can, navigate),
		...actionItems(can, navigate),
		...hosts.map((host) => proxyHostItem(host, navigate)),
		...redirections.map((host) => redirectionHostItem(host, navigate)),
		...deadHosts.map((host) => deadHostItem(host, navigate)),
		...accessLists.map((list) => accessListItem(list, navigate)),
		...streams.map((stream) => streamItem(stream, navigate)),
		...users.map((user) => userItem(user, navigate)),
	];
}

export function groupItems(items: QuickSearchItem[]): QuickSearchGroup[] {
	const groups = new Map<string, QuickSearchItem[]>();
	for (const item of items) groups.set(item.groupMessageId, [...(groups.get(item.groupMessageId) ?? []), item]);
	return [...groups].map(([value, grouped]) => ({ value, items: grouped }));
}
