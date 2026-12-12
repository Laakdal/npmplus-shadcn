import { type Icon, IconPlus, IconServer } from "@tabler/icons-react";
import type { UseQueryResult } from "@tanstack/react-query";
import { type NavigateFunction, useNavigate } from "react-router-dom";
import type { ProxyHost } from "src/api/backend";
import { type NavItem, navigation } from "src/components/layout/navigation";
import { showProxyHostDialog } from "src/dialogs/proxy-host/ProxyHostDialog";
import { useProxyHosts, useUser } from "src/hooks";
import { intl } from "src/locale";
import { hasPermission, MANAGE, PROXY_HOSTS, type Section, VIEW } from "src/modules/Permissions";

export type QuickSearchItem = {
	key: string;
	/** Locale key of the group heading */
	group: string;
	label: string;
	detail?: string;
	/** Everything the filter matches, lower-cased */
	text: string;
	icon?: Icon;
	select: () => void;
};

export type QuickSearchGroup = { value: string; items: QuickSearchItem[] };

type Can = (section: Section | undefined, permission: typeof VIEW | typeof MANAGE) => boolean;

type HostSource = {
	section: Section;
	useItems: (enabled: boolean, navigate: NavigateFunction) => QuickSearchItem[];
};

function hostSource<Host>(source: {
	section: Section;
	useHosts: (options: { enabled: boolean }) => UseQueryResult<Host[]>;
	toItem: (host: Host, navigate: NavigateFunction) => QuickSearchItem;
}): HostSource {
	return {
		section: source.section,
		useItems: (enabled, navigate) =>
			(source.useHosts({ enabled }).data ?? []).map((host) => source.toItem(host, navigate)),
	};
}

const destination = (host: ProxyHost) => `${host.forwardScheme}://${host.forwardHost}:${host.forwardPort}`;

const hostSources: HostSource[] = [
	hostSource({
		section: PROXY_HOSTS,
		useHosts: (options) => useProxyHosts(undefined, options),
		toItem: (host, navigate) => ({
			key: `proxy-host-${host.id}`,
			group: "proxy-hosts",
			label: host.domainNames.join(", "),
			detail: destination(host),
			text: [...host.domainNames, destination(host)].join(" ").toLowerCase(),
			icon: IconServer,
			select: () => {
				navigate("/nginx/proxy");
				showProxyHostDialog(host.id);
			},
		}),
	}),
];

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
				group: "quick-search.pages",
				label,
				text: label.toLowerCase(),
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
			group: "quick-search.actions",
			label,
			text: label.toLowerCase(),
			icon: IconPlus,
			select: () => {
				navigate("/nginx/proxy");
				showProxyHostDialog("new");
			},
		},
	];
}

/** What the signed-in user may open from quick search. Hosts load only while the popup is open. */
export function useQuickSearchItems(open: boolean): QuickSearchItem[] {
	const navigate = useNavigate();
	const { data: user } = useUser("me");
	const can: Can = (section, permission) =>
		!section || hasPermission(section, permission, user?.permissions, user?.roles);
	// biome-ignore lint/correctness/useHookAtTopLevel: hostSources is a fixed module-level array, so the hooks run in the same order every render
	const hosts = hostSources.flatMap((source) => source.useItems(open && can(source.section, VIEW), navigate));
	return [...pageItems(can, navigate), ...actionItems(can, navigate), ...hosts];
}

export function groupItems(items: QuickSearchItem[]): QuickSearchGroup[] {
	const groups = new Map<string, QuickSearchItem[]>();
	for (const item of items) groups.set(item.group, [...(groups.get(item.group) ?? []), item]);
	return [...groups].map(([value, grouped]) => ({ value, items: grouped }));
}
