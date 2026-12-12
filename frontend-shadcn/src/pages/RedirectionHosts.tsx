import { IconHelp, IconPlus } from "@tabler/icons-react";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { deleteRedirectionHost, type RedirectionHost, toggleRedirectionHost } from "src/api/backend";
import { DataList } from "src/components/data-list/DataList";
import { RowActions } from "src/components/data-list/ObjectActions";
import type { ObjectType } from "src/components/data-list/objectType";
import { EmptyState } from "src/components/EmptyState";
import { HasPermission } from "src/components/HasPermission";
import { Created, certificateLabel, Domains, NginxError } from "src/components/host/HostCells";
import { Loading } from "src/components/Loading";
import { PageHeader } from "src/components/layout/PageHeader";
import { StatusDot } from "src/components/StatusDot";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Button } from "src/components/ui/button";
import { useLocaleState } from "src/context";
import { showHelpDialog } from "src/dialogs/HelpDialog";
import { showRedirectionHostDialog } from "src/dialogs/redirection-host/RedirectionHostDialog";
import { KEEP_SCHEME } from "src/dialogs/redirection-host/values";
import { useRedirectionHosts } from "src/hooks";
import { formatDateTime, intl, T } from "src/locale";
import { getDirectory } from "src/modules/Directory";
import { MANAGE, REDIRECTION_HOSTS, VIEW } from "src/modules/Permissions";

const schemeLabel = ({ forwardScheme }: RedirectionHost) =>
	forwardScheme === KEEP_SCHEME ? intl.formatMessage({ id: "redirection-host.keep-scheme" }) : forwardScheme;

const redirectionHosts: ObjectType<RedirectionHost> = {
	object: "redirection-host",
	countKey: "redirection-hosts.count",
	queryKeys: ["redirection-hosts", "redirection-host"],
	section: REDIRECTION_HOSTS,
	name: (host) => host.domainNames.join(", "),
	detail: (host) => host.forwardDomainName,
	toggle: (host, enabled) => toggleRedirectionHost(host.id, enabled),
	remove: (host) => deleteRedirectionHost(host.id),
	edit: (host) => showRedirectionHostDialog(host.id),
};

const column = createColumnHelper<RedirectionHost>();
const columns: ColumnDef<RedirectionHost, any>[] = [
	column.accessor((host) => host.domainNames.join(", "), {
		id: "domainNames",
		enableHiding: false,
		meta: { label: "column.source" },
		cell: ({ row }) => <Domains host={row.original} />,
	}),
	column.accessor("forwardHttpCode", { meta: { label: "column.http-code" } }),
	column.accessor(schemeLabel, { id: "forwardScheme", meta: { label: "column.scheme" } }),
	column.accessor("forwardDomainName", {
		meta: { label: "column.destination" },
		cell: ({ getValue }) => <span className="break-all whitespace-normal">{getValue()}</span>,
	}),
	column.accessor((host) => host.certificate?.provider ?? "http-only", {
		id: "certificate",
		meta: { label: "column.ssl" },
		cell: ({ row }) => <T id={certificateLabel(row.original)} />,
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

function HostCard({ host }: { host: RedirectionHost }) {
	const { locale } = useLocaleState();
	return (
		<div className="space-y-3">
			<div className="space-y-1">
				<Domains host={host} />
				<p className="text-xs text-muted-foreground">
					<T id="created-on" data={{ date: formatDateTime(host.createdOn, locale) }} />
				</p>
				<p className="break-all text-muted-foreground">{host.forwardDomainName}</p>
			</div>
			{host.meta.nginxErr && <NginxError error={host.meta.nginxErr} />}
			<div className="flex items-start justify-between gap-3">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
					<StatusDot enabled={host.enabled} online={host.meta.nginxOnline} />
					<span className="text-muted-foreground">{host.forwardHttpCode}</span>
					<span className="text-muted-foreground">{schemeLabel(host)}</span>
					<span className="text-muted-foreground">
						<T id={certificateLabel(host)} />
					</span>
				</div>
				<RowActions type={redirectionHosts} row={host} />
			</div>
		</div>
	);
}

const searchValues = (host: RedirectionHost) => [...host.domainNames, host.forwardDomainName, getDirectory(host)];

function RedirectionHostList() {
	const { data = [], isLoading, error } = useRedirectionHosts(["owner", "certificate"]);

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
			type={redirectionHosts}
			data={data}
			columns={columns}
			groupBy={getDirectory}
			renderGroupLabel={(key) => key || <T id="redirection-host.no-directory" />}
			renderCard={(host) => <HostCard host={host} />}
			summary={intl.formatMessage(
				{ id: "redirection-hosts.summary" },
				{ count: data.length, b: (chunks) => <strong>{chunks}</strong> },
			)}
			caption={intl.formatMessage({ id: "redirection-hosts" })}
			columnsKey="npmplus-columns-redirection-hosts"
			searchValues={searchValues}
			actions={
				<HasPermission section={REDIRECTION_HOSTS} permission={MANAGE} hideError>
					<Button onClick={() => showRedirectionHostDialog("new")}>
						<IconPlus data-icon="inline-start" />
						<T id="object.add" tData={{ object: "redirection-host" }} />
					</Button>
				</HasPermission>
			}
			empty={
				<EmptyState
					object="redirection-host"
					objects="redirection-hosts"
					section={REDIRECTION_HOSTS}
					onAdd={() => showRedirectionHostDialog("new")}
				/>
			}
		/>
	);
}

export default function RedirectionHosts() {
	return (
		<>
			<PageHeader
				title={<T id="redirection-hosts" />}
				description={<T id="redirection-hosts.description" />}
				actions={
					<Button variant="outline" onClick={() => showHelpDialog("RedirectionHosts")}>
						<IconHelp data-icon="inline-start" />
						<T id="help" />
					</Button>
				}
			/>
			<HasPermission section={REDIRECTION_HOSTS} permission={VIEW}>
				<RedirectionHostList />
			</HasPermission>
		</>
	);
}
