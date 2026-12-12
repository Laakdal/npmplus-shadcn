import { IconHelp, IconPlus } from "@tabler/icons-react";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { type DeadHost, deleteDeadHost, toggleDeadHost } from "src/api/backend";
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
import { showDeadHostDialog } from "src/dialogs/dead-host/DeadHostDialog";
import { showHelpDialog } from "src/dialogs/HelpDialog";
import { useDeadHosts } from "src/hooks";
import { formatDateTime, intl, T } from "src/locale";
import { getDirectory } from "src/modules/Directory";
import { DEAD_HOSTS, MANAGE, VIEW } from "src/modules/Permissions";

const deadHosts: ObjectType<DeadHost> = {
	object: "dead-host",
	countKey: "dead-hosts.count",
	queryKeys: ["dead-hosts", "dead-host"],
	section: DEAD_HOSTS,
	name: (host) => host.domainNames.join(", "),
	toggle: (host, enabled) => toggleDeadHost(host.id, enabled),
	remove: (host) => deleteDeadHost(host.id),
	edit: (host) => showDeadHostDialog(host.id),
};

const column = createColumnHelper<DeadHost>();
const columns: ColumnDef<DeadHost, any>[] = [
	column.accessor((host) => host.domainNames.join(", "), {
		id: "domainNames",
		enableHiding: false,
		meta: { label: "column.source" },
		cell: ({ row }) => <Domains host={row.original} />,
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

function HostCard({ host }: { host: DeadHost }) {
	const { locale } = useLocaleState();
	return (
		<div className="space-y-3">
			<div className="space-y-1">
				<Domains host={host} />
				<p className="text-xs text-muted-foreground">
					<T id="created-on" data={{ date: formatDateTime(host.createdOn, locale) }} />
				</p>
			</div>
			{host.meta.nginxErr && <NginxError error={host.meta.nginxErr} />}
			<div className="flex items-start justify-between gap-3">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
					<StatusDot enabled={host.enabled} online={host.meta.nginxOnline} />
					<span className="text-muted-foreground">
						<T id={certificateLabel(host)} />
					</span>
				</div>
				<RowActions type={deadHosts} row={host} />
			</div>
		</div>
	);
}

const searchValues = (host: DeadHost) => [...host.domainNames, getDirectory(host)];

function DeadHostList() {
	const { data = [], isLoading, error } = useDeadHosts(["owner", "certificate"]);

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
			type={deadHosts}
			data={data}
			columns={columns}
			groupBy={getDirectory}
			renderGroupLabel={(key) => key || <T id="dead-host.no-directory" />}
			renderCard={(host) => <HostCard host={host} />}
			summary={intl.formatMessage(
				{ id: "dead-hosts.summary" },
				{ count: data.length, b: (chunks) => <strong>{chunks}</strong> },
			)}
			caption={intl.formatMessage({ id: "dead-hosts" })}
			columnsKey="npmplus-columns-dead-hosts"
			searchValues={searchValues}
			actions={
				<HasPermission section={DEAD_HOSTS} permission={MANAGE} hideError>
					<Button onClick={() => showDeadHostDialog("new")}>
						<IconPlus data-icon="inline-start" />
						<T id="object.add" tData={{ object: "dead-host" }} />
					</Button>
				</HasPermission>
			}
			empty={
				<EmptyState
					object="dead-host"
					objects="dead-hosts"
					section={DEAD_HOSTS}
					onAdd={() => showDeadHostDialog("new")}
				/>
			}
		/>
	);
}

export default function DeadHosts() {
	return (
		<>
			<PageHeader
				title={<T id="dead-hosts" />}
				description={<T id="dead-hosts.description" />}
				actions={
					<Button variant="outline" onClick={() => showHelpDialog("DeadHosts")}>
						<IconHelp data-icon="inline-start" />
						<T id="help" />
					</Button>
				}
			/>
			<HasPermission section={DEAD_HOSTS} permission={VIEW}>
				<DeadHostList />
			</HasPermission>
		</>
	);
}
