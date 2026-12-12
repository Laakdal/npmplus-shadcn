import { IconHelp, IconPlus } from "@tabler/icons-react";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { cn } from "cn";
import { deleteProxyHost, type ProxyHost, toggleProxyHost } from "src/api/backend";
import { DataList } from "src/components/data-list/DataList";
import { RowActions } from "src/components/data-list/ObjectActions";
import type { ObjectType } from "src/components/data-list/objectType";
import { EmptyState } from "src/components/EmptyState";
import { HasPermission } from "src/components/HasPermission";
import { Loading } from "src/components/Loading";
import { PageHeader } from "src/components/layout/PageHeader";
import { StatusDot } from "src/components/StatusDot";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Button } from "src/components/ui/button";
import { useLocaleState } from "src/context";
import { showHelpDialog } from "src/dialogs/HelpDialog";
import { showProxyHostDialog } from "src/dialogs/proxy-host/ProxyHostDialog";
import { getDirectory, useProxyHosts } from "src/hooks";
import { formatDateTime, intl, T } from "src/locale";
import { domainParts } from "src/modules/DomainParts";
import { MANAGE, PROXY_HOSTS, VIEW } from "src/modules/Permissions";
import { destination } from "src/modules/ProxyHost";

const linkClass = "hover:underline underline-offset-4";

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

const proxyHosts: ObjectType<ProxyHost> = {
	object: "proxy-host",
	countKey: "proxy-hosts.count",
	queryKeys: ["proxy-hosts", "proxy-host"],
	section: PROXY_HOSTS,
	name: (host) => host.domainNames.join(", "),
	detail: destination,
	toggle: (host, enabled) => toggleProxyHost(host.id, enabled),
	remove: (host) => deleteProxyHost(host.id),
	edit: (host) => showProxyHostDialog(host.id),
	clone: (host) => showProxyHostDialog(host.id, true),
};

const column = createColumnHelper<ProxyHost>();
const columns: ColumnDef<ProxyHost, any>[] = [
	column.accessor((host) => host.domainNames.join(", "), {
		id: "domainNames",
		enableHiding: false,
		meta: { label: "column.source" },
		cell: ({ row }) => <Domains host={row.original} />,
	}),
	column.accessor(destination, {
		id: "forwardHost",
		meta: { label: "column.destination" },
		cell: ({ row }) => <Destination host={row.original} />,
	}),
	column.accessor((host) => host.certificate?.provider ?? "http-only", {
		id: "certificate",
		meta: { label: "column.ssl" },
		cell: ({ row }) => <T id={certificateLabel(row.original)} />,
	}),
	column.accessor(accessLabel, {
		id: "accessList",
		meta: { label: "column.access" },
		cell: ({ row }) => <Access host={row.original} />,
	}),
	column.accessor((host) => (!host.enabled ? "3disabled" : host.meta.nginxOnline ? "2online" : "1offline"), {
		id: "enabled",
		meta: { label: "column.status" },
		cell: ({ row: { original: host } }) => (
			<StatusDot enabled={host.enabled} online={host.meta.nginxOnline} error={host.meta.nginxErr} />
		),
	}),
	column.accessor("createdOn", {
		meta: { label: "column.created" },
		cell: ({ row }) => <Created host={row.original} />,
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
				<RowActions type={proxyHosts} row={host} />
			</div>
		</div>
	);
}

const searchValues = (host: ProxyHost) => [
	...host.domainNames,
	host.forwardHost,
	`${host.forwardPort}`,
	getDirectory(host),
];

function ProxyHostList() {
	const { data = [], isLoading, error } = useProxyHosts(["owner", "access_lists", "certificate"]);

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

	return (
		<DataList
			type={proxyHosts}
			data={data}
			columns={columns}
			groupBy={getDirectory}
			renderGroupLabel={(key) => key || <T id="proxy-host.no-directory" />}
			renderCard={(host) => <HostCard host={host} />}
			summary={intl.formatMessage(
				{ id: "proxy-hosts.summary" },
				{ count: data.length, b: (chunks) => <strong>{chunks}</strong> },
			)}
			caption={intl.formatMessage({ id: "proxy-hosts" })}
			columnsKey="npmplus-columns-proxy-hosts"
			searchValues={searchValues}
			actions={
				<HasPermission section={PROXY_HOSTS} permission={MANAGE} hideError>
					<Button onClick={() => showProxyHostDialog("new")}>
						<IconPlus data-icon="inline-start" />
						<T id="object.add" tData={{ object: "proxy-host" }} />
					</Button>
				</HasPermission>
			}
			empty={
				<EmptyState
					object="proxy-host"
					objects="proxy-hosts"
					section={PROXY_HOSTS}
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
