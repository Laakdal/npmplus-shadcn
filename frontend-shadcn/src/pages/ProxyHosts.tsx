import { IconCopy, IconDots, IconHelp, IconPlus, IconPower, IconSearch, IconTrash } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { cn } from "cn";
import { useState } from "react";
import { deleteProxyHost, type ProxyHost, toggleProxyHost } from "src/api/backend";
import { DataList } from "src/components/data-list/DataList";
import { EmptyState } from "src/components/EmptyState";
import { HasPermission } from "src/components/HasPermission";
import { Loading } from "src/components/Loading";
import { PageHeader } from "src/components/layout/PageHeader";
import { StatusDot } from "src/components/StatusDot";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Button } from "src/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "src/components/ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "src/components/ui/input-group";
import { useLocaleState } from "src/context";
import { showConfirmDialog } from "src/dialogs/ConfirmDialog";
import { showHelpDialog } from "src/dialogs/HelpDialog";
import { showProxyHostDialog } from "src/dialogs/proxy-host/ProxyHostDialog";
import { getDirectory, useProxyHosts, useUser } from "src/hooks";
import { showError, showObjectSuccess, showObjectsSuccess } from "src/lib/notify";
import { formatDateTime, intl, T } from "src/locale";
import { domainParts } from "src/modules/DomainParts";
import { hasPermission, MANAGE, PROXY_HOSTS, VIEW } from "src/modules/Permissions";

const linkClass = "hover:underline underline-offset-4";

const destination = (host: ProxyHost) =>
	`${host.forwardScheme}://${host.forwardHost}${host.forwardPort ? `:${host.forwardPort}` : ""}`;

const certificateLabel = ({ certificate }: ProxyHost) => {
	if (!certificate) return "no-tls";
	const labels: Record<string, string> = { letsencrypt: "lets-encrypt", other: "certificates.custom" };
	return labels[certificate.provider] ?? certificate.provider;
};

const accessLabel = ({ accessLists, npmplusAccessListType }: ProxyHost) =>
	accessLists?.length === 1
		? accessLists[0].name
		: intl.formatMessage({ id: npmplusAccessListType === "custom" ? "access-list.custom" : "access-list.public" });

function DomainName({ domain }: { domain: string }) {
	const [subdomain, mainDomain] = domainParts(domain);
	return (
		<>
			<span>{subdomain}</span>
			{mainDomain && <span className="text-muted-foreground">{mainDomain}</span>}
		</>
	);
}

function Domains({ host }: { host: ProxyHost }) {
	return (
		<div className="flex flex-wrap gap-x-3 whitespace-normal">
			{host.domainNames.map((domain) =>
				domain.includes("*") ? (
					<span key={domain} className="break-all">
						<DomainName domain={domain} />
					</span>
				) : (
					<a
						key={domain}
						href={`http://${domain}`}
						target="_blank"
						rel="noopener"
						className={cn(linkClass, "break-all")}
					>
						<DomainName domain={domain} />
					</a>
				),
			)}
		</div>
	);
}

function Created({ host }: { host: ProxyHost }) {
	const { locale } = useLocaleState();
	return (
		<span className="whitespace-normal text-muted-foreground xl:whitespace-nowrap">
			{formatDateTime(host.createdOn, locale)}
		</span>
	);
}

function Destination({ host }: { host: ProxyHost }) {
	const url = destination(host);
	if (!["http", "https"].includes(host.forwardScheme)) {
		return <span className="break-all">{url}</span>;
	}
	return (
		<a href={url} target="_blank" rel="noopener" className={cn(linkClass, "break-all")}>
			{url}
		</a>
	);
}

function Access({ host }: { host: ProxyHost }) {
	const hasLocationAccess = host.locations?.some(
		(location) => location.npmplusAccessListType === "custom" && location.npmplusAccessListIds?.length > 0,
	);
	return <span className={cn("whitespace-normal", hasLocationAccess && "font-semibold")}>{accessLabel(host)}</span>;
}

function RowActions({ host }: { host: ProxyHost }) {
	const queryClient = useQueryClient();

	const refresh = () => {
		queryClient.invalidateQueries({ queryKey: ["proxy-hosts"] });
		queryClient.invalidateQueries({ queryKey: ["proxy-host", host.id] });
	};

	const toggle = async () => {
		try {
			await toggleProxyHost(host.id, !host.enabled);
			showObjectSuccess("proxy-host", host.enabled ? "disabled" : "enabled");
		} catch (err) {
			showError(intl.formatMessage({ id: err instanceof Error ? err.message : String(err) }));
		}
		refresh();
	};

	const confirmDelete = () =>
		showConfirmDialog({
			title: <T id="object.delete" tData={{ object: "proxy-host" }} />,
			children: (
				<>
					<T id="object.delete.content" tData={{ object: "proxy-host" }} />
					<p className="mt-2 font-medium text-foreground">{host.domainNames.join(", ")}</p>
					<p>{destination(host)}</p>
				</>
			),
			confirmLabel: <T id="action.delete" />,
			onConfirm: async () => {
				await deleteProxyHost(host.id);
				showObjectSuccess("proxy-host", "deleted");
				refresh();
			},
		});

	return (
		<div className="flex items-center justify-end gap-1">
			<Button variant="ghost" onClick={() => showProxyHostDialog(host.id)}>
				<T id="action.edit" />
			</Button>
			<HasPermission section={PROXY_HOSTS} permission={MANAGE} hideError>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label={intl.formatMessage({ id: "action.more" })}
							/>
						}
					>
						<IconDots />
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end" className="w-40">
						<DropdownMenuItem onClick={() => showProxyHostDialog(host.id, true)}>
							<IconCopy />
							<T id="action.clone" />
						</DropdownMenuItem>
						<DropdownMenuItem onClick={toggle}>
							<IconPower />
							<T id={host.enabled ? "action.disable" : "action.enable"} />
						</DropdownMenuItem>
						<DropdownMenuSeparator />
						<DropdownMenuItem variant="destructive" onClick={confirmDelete}>
							<IconTrash />
							<T id="action.delete" />
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</HasPermission>
		</div>
	);
}

const countLabel = (count: number) => intl.formatMessage({ id: "proxy-hosts.count" }, { count });

const errorText = (err: unknown) => intl.formatMessage({ id: err instanceof Error ? err.message : String(err) });

type Action = "enabled" | "disabled" | "deleted";

function BulkActions({ hosts, keep }: { hosts: ProxyHost[]; keep: (hosts: ProxyHost[]) => void }) {
	const queryClient = useQueryClient();
	const [busy, setBusy] = useState(false);
	const toEnable = hosts.filter((host) => !host.enabled);
	const toDisable = hosts.filter((host) => host.enabled);

	/** One host at a time, because NPMplus reloads nginx after each change. */
	const run = async (targets: ProxyHost[], call: (host: ProxyHost) => Promise<unknown>, action: Action) => {
		const failed: ProxyHost[] = [];
		let error: unknown;
		for (const host of targets) {
			try {
				await call(host);
			} catch (err) {
				failed.push(host);
				error ??= err;
			}
		}
		const done = targets.length - failed.length;
		if (done > 0) showObjectsSuccess("proxy-hosts.count", done, action);
		keep(failed);
		queryClient.invalidateQueries({ queryKey: ["proxy-hosts"] });
		queryClient.invalidateQueries({ queryKey: ["proxy-host"] });
		return { failed, error };
	};

	const toggle = async (targets: ProxyHost[], enabled: boolean) => {
		setBusy(true);
		const { error } = await run(
			targets,
			(host) => toggleProxyHost(host.id, enabled),
			enabled ? "enabled" : "disabled",
		);
		if (error) showError(errorText(error));
		setBusy(false);
	};

	const confirmDelete = () => {
		let remaining = hosts;
		showConfirmDialog({
			title: <T id="object.delete" data={{ object: countLabel(hosts.length) }} />,
			children: (
				<>
					<T id="object.delete-many.content" data={{ objects: countLabel(hosts.length) }} />
					<ul className="mt-2 font-medium text-foreground">
						{hosts.map((host) => (
							<li key={host.id}>{host.domainNames.join(", ")}</li>
						))}
					</ul>
				</>
			),
			confirmLabel: <T id="action.delete" />,
			onConfirm: async () => {
				const { failed, error } = await run(remaining, (host) => deleteProxyHost(host.id), "deleted");
				remaining = failed;
				if (error) throw error;
			},
		});
	};

	return (
		<>
			{toEnable.length > 0 && (
				<Button variant="outline" disabled={busy} onClick={() => toggle(toEnable, true)}>
					<IconPower data-icon="inline-start" />
					<T id="action.enable-count" data={{ count: toEnable.length }} />
				</Button>
			)}
			{toDisable.length > 0 && (
				<Button variant="outline" disabled={busy} onClick={() => toggle(toDisable, false)}>
					<IconPower data-icon="inline-start" />
					<T id="action.disable-count" data={{ count: toDisable.length }} />
				</Button>
			)}
			<Button variant="destructive" disabled={busy} onClick={confirmDelete}>
				<IconTrash data-icon="inline-start" />
				<T id="action.delete-count" data={{ count: hosts.length }} />
			</Button>
		</>
	);
}

const column = createColumnHelper<ProxyHost>();
const columns: ColumnDef<ProxyHost, any>[] = [
	column.accessor((host) => host.domainNames.join(", "), {
		id: "domainNames",
		enableHiding: false,
		header: () => <T id="column.source" />,
		cell: ({ row }) => <Domains host={row.original} />,
	}),
	column.accessor(destination, {
		id: "forwardHost",
		header: () => <T id="column.destination" />,
		meta: { label: "column.destination" },
		cell: ({ row }) => <Destination host={row.original} />,
	}),
	column.accessor((host) => host.certificate?.provider ?? "http-only", {
		id: "certificate",
		header: () => <T id="column.ssl" />,
		meta: { label: "column.ssl" },
		cell: ({ row }) => <T id={certificateLabel(row.original)} />,
	}),
	column.accessor(accessLabel, {
		id: "accessList",
		header: () => <T id="column.access" />,
		meta: { label: "column.access" },
		cell: ({ row }) => <Access host={row.original} />,
	}),
	column.accessor((host) => (!host.enabled ? "3disabled" : host.meta.nginxOnline ? "2online" : "1offline"), {
		id: "enabled",
		header: () => <T id="column.status" />,
		meta: { label: "column.status" },
		cell: ({ row: { original: host } }) => (
			<StatusDot enabled={host.enabled} online={host.meta.nginxOnline} error={host.meta.nginxErr} />
		),
	}),
	column.accessor("createdOn", {
		header: () => <T id="column.created" />,
		meta: { label: "column.created" },
		cell: ({ row }) => <Created host={row.original} />,
	}),
	column.display({
		id: "actions",
		enableHiding: false,
		header: () => (
			<span className="sr-only">
				<T id="column.actions" />
			</span>
		),
		cell: ({ row }) => <RowActions host={row.original} />,
	}),
];

function NginxError({ error }: { error: string }) {
	const [first, ...rest] = error.trim().split("\n");
	return (
		<details className="group font-mono text-xs text-destructive">
			<summary className="cursor-pointer list-none truncate rounded-sm outline-none group-open:wrap-anywhere group-open:whitespace-normal focus-visible:ring-3 focus-visible:ring-ring/50">
				{first}
			</summary>
			<p className="wrap-anywhere whitespace-pre-wrap">{rest.join("\n")}</p>
		</details>
	);
}

function HostCard({ host }: { host: ProxyHost }) {
	const { locale } = useLocaleState();
	return (
		<div className="space-y-3">
			<div className="space-y-1">
				<Domains host={host} />
				<p className="text-xs text-muted-foreground">
					<T id="created-on" data={{ date: formatDateTime(host.createdOn, locale) }} />
				</p>
				<div className="text-muted-foreground">
					<Destination host={host} />
				</div>
			</div>
			{host.meta.nginxErr && <NginxError error={host.meta.nginxErr} />}
			<div className="flex items-start justify-between gap-3">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
					<StatusDot enabled={host.enabled} online={host.meta.nginxOnline} />
					<span className="text-muted-foreground">
						<T id={certificateLabel(host)} />
					</span>
					<span className="text-muted-foreground">
						<Access host={host} />
					</span>
				</div>
				<RowActions host={host} />
			</div>
		</div>
	);
}

const matches = (host: ProxyHost, search: string) =>
	[...host.domainNames, host.forwardHost, `${host.forwardPort}`, getDirectory(host)].some((value) =>
		value.toLowerCase().includes(search),
	);

function ProxyHostList() {
	const [searchText, setSearchText] = useState("");
	const { data = [], isLoading, error } = useProxyHosts(["owner", "access_lists", "certificate"]);
	const { data: user } = useUser("me");
	const canManage = hasPermission(PROXY_HOSTS, MANAGE, user?.permissions, user?.roles);

	if (isLoading) {
		return <Loading />;
	}

	if (error) {
		return (
			<Alert variant="destructive">
				<AlertDescription>
					<T id={error.message} />
				</AlertDescription>
			</Alert>
		);
	}

	const search = searchText.toLowerCase().trim();
	const hosts = search ? data.filter((host) => matches(host, search)) : data;

	return (
		<DataList
			data={hosts}
			columns={columns}
			groupBy={hosts.some(getDirectory) ? getDirectory : undefined}
			renderGroupLabel={(key) => key || <T id="proxy-host.no-directory" />}
			renderCard={(host) => <HostCard host={host} />}
			summary={intl.formatMessage(
				{ id: "proxy-hosts.summary" },
				{ count: data.length, b: (chunks) => <strong>{chunks}</strong> },
			)}
			caption={intl.formatMessage({ id: "proxy-hosts" })}
			columnsKey="npmplus-columns-proxy-hosts"
			search={
				data.length > 0 && (
					<InputGroup className="w-full max-w-125">
						<InputGroupAddon>
							<IconSearch />
						</InputGroupAddon>
						<InputGroupInput
							type="search"
							autoComplete="off"
							aria-label={intl.formatMessage({ id: "search" })}
							placeholder={intl.formatMessage({ id: "search" })}
							value={searchText}
							onChange={(event) => setSearchText(event.target.value)}
						/>
					</InputGroup>
				)
			}
			actions={
				data.length > 0 && (
					<HasPermission section={PROXY_HOSTS} permission={MANAGE} hideError>
						<Button onClick={() => showProxyHostDialog("new")}>
							<IconPlus data-icon="inline-start" />
							<T id="object.add" tData={{ object: "proxy-host" }} />
						</Button>
					</HasPermission>
				)
			}
			selection={
				canManage
					? {
							rowId: (host) => String(host.id),
							rowLabel: (host) => host.domainNames.join(", "),
							countLabel,
							actions: (ticked, keep) => <BulkActions hosts={ticked} keep={keep} />,
						}
					: undefined
			}
			empty={
				<EmptyState
					object="proxy-host"
					objects="proxy-hosts"
					section={PROXY_HOSTS}
					isFiltered={data.length > 0 && search !== ""}
					onAdd={() => showProxyHostDialog("new")}
				/>
			}
		/>
	);
}

export default function ProxyHosts() {
	return (
		<>
			<PageHeader
				title={<T id="proxy-hosts" />}
				description={<T id="proxy-hosts.description" />}
				actions={
					<Button variant="outline" onClick={() => showHelpDialog("ProxyHosts")}>
						<IconHelp data-icon="inline-start" />
						<T id="help" />
					</Button>
				}
			/>
			<HasPermission section={PROXY_HOSTS} permission={VIEW}>
				<ProxyHostList />
			</HasPermission>
		</>
	);
}
