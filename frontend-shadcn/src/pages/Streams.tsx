import { IconHelp, IconPlus } from "@tabler/icons-react";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { deleteStream, type Stream, toggleStream } from "src/api/backend";
import { DataList } from "src/components/data-list/DataList";
import { RowActions } from "src/components/data-list/ObjectActions";
import type { ObjectType } from "src/components/data-list/objectType";
import { EmptyState } from "src/components/EmptyState";
import { HasPermission } from "src/components/HasPermission";
import { Created, certificateLabel, NginxError } from "src/components/host/HostCells";
import { Loading } from "src/components/Loading";
import { PageHeader } from "src/components/layout/PageHeader";
import { StatusDot } from "src/components/StatusDot";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Badge } from "src/components/ui/badge";
import { Button } from "src/components/ui/button";
import { useLocaleState } from "src/context";
import { showHelpDialog } from "src/dialogs/HelpDialog";
import { showStreamDialog } from "src/dialogs/stream/StreamDialog";
import { useStreams } from "src/hooks";
import { formatDateTime, intl, T } from "src/locale";
import { getDirectory } from "src/modules/Directory";
import { MANAGE, STREAMS, VIEW } from "src/modules/Permissions";
import { streamDestination, streamName } from "src/modules/Stream";

/** The Reference's order, with the locale key each flag shows as. */
const protocolFlags = [
	["tcpForwarding", "streams.tcp"],
	["npmplusProxyProtocolForwarding", "streams.pp"],
	["npmplusProxyTls", "streams.tls"],
	["udpForwarding", "streams.udp"],
] as const;

const protocolLabels = (stream: Stream) =>
	protocolFlags.filter(([flag]) => stream[flag]).map(([, label]) => intl.formatMessage({ id: label }));

function Protocols({ stream }: { stream: Stream }) {
	return (
		<span className="flex flex-wrap gap-1">
			{protocolLabels(stream).map((label) => (
				<Badge key={label} variant="secondary">
					{label}
				</Badge>
			))}
		</span>
	);
}

const streams: ObjectType<Stream> = {
	object: "stream",
	countKey: "streams.count",
	queryKeys: ["streams", "stream"],
	section: STREAMS,
	name: streamName,
	detail: streamDestination,
	toggle: (stream, enabled) => toggleStream(stream.id, enabled),
	remove: (stream) => deleteStream(stream.id),
	edit: (stream) => showStreamDialog(stream.id),
};

const column = createColumnHelper<Stream>();
const columns: ColumnDef<Stream, any>[] = [
	column.accessor((stream) => Number.parseInt(`${stream.incomingPort}`, 10), {
		id: "incomingPort",
		enableHiding: false,
		meta: { label: "column.incoming-port" },
		cell: ({ row }) => <span className="font-medium">{row.original.incomingPort}</span>,
	}),
	column.accessor((stream) => stream.npmplusDescription || "", {
		id: "npmplusDescription",
		meta: { label: "column.description" },
		cell: ({ getValue }) => <span className="break-all whitespace-normal">{getValue() || "—"}</span>,
	}),
	column.accessor(streamDestination, {
		id: "destination",
		meta: { label: "column.destination" },
		cell: ({ getValue }) => <span className="break-all whitespace-normal">{getValue()}</span>,
	}),
	column.accessor((stream) => protocolLabels(stream).join(" "), {
		id: "protocol",
		meta: { label: "column.protocol" },
		cell: ({ row }) => <Protocols stream={row.original} />,
	}),
	column.accessor((stream) => stream.certificate?.provider ?? "http-only", {
		id: "certificate",
		meta: { label: "column.ssl" },
		cell: ({ row }) => <T id={certificateLabel(row.original)} />,
	}),
	column.accessor((stream) => (!stream.enabled ? "3disabled" : stream.meta.nginxOnline ? "2online" : "1offline"), {
		id: "enabled",
		meta: { label: "column.status" },
		cell: ({ row: { original: stream } }) => (
			<StatusDot enabled={stream.enabled} online={stream.meta.nginxOnline} error={stream.meta.nginxErr} />
		),
	}),
	column.accessor("createdOn", {
		meta: { label: "column.created" },
		cell: ({ row }) => <Created host={row.original} />,
	}),
];

function StreamCard({ stream }: { stream: Stream }) {
	const { locale } = useLocaleState();
	return (
		<div className="space-y-3">
			<div className="space-y-1">
				<p className="font-medium">{streamName(stream)}</p>
				<p className="text-xs text-muted-foreground">
					<T id="created-on" data={{ date: formatDateTime(stream.createdOn, locale) }} />
				</p>
				<p className="break-all text-muted-foreground">{streamDestination(stream)}</p>
			</div>
			{stream.meta.nginxErr && <NginxError error={stream.meta.nginxErr} />}
			<div className="flex items-start justify-between gap-3">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
					<StatusDot enabled={stream.enabled} online={stream.meta.nginxOnline} />
					<Protocols stream={stream} />
					<span className="text-muted-foreground">
						<T id={certificateLabel(stream)} />
					</span>
				</div>
				<RowActions type={streams} row={stream} />
			</div>
		</div>
	);
}

const searchValues = (stream: Stream) => [
	`${stream.incomingPort}`,
	`${stream.forwardingPort ?? ""}`,
	stream.forwardingHost,
	stream.npmplusDescription ?? "",
	getDirectory(stream),
];

function StreamList() {
	const { data = [], isLoading, error } = useStreams(["owner", "certificate"]);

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
			type={streams}
			data={data}
			columns={columns}
			groupBy={getDirectory}
			renderGroupLabel={(key) => key || <T id="stream.no-directory" />}
			renderCard={(stream) => <StreamCard stream={stream} />}
			summary={intl.formatMessage(
				{ id: "streams.summary" },
				{ count: data.length, b: (chunks) => <strong>{chunks}</strong> },
			)}
			caption={intl.formatMessage({ id: "streams" })}
			columnsKey="npmplus-columns-streams"
			searchValues={searchValues}
			actions={
				<HasPermission section={STREAMS} permission={MANAGE} hideError>
					<Button onClick={() => showStreamDialog("new")}>
						<IconPlus data-icon="inline-start" />
						<T id="object.add" tData={{ object: "stream" }} />
					</Button>
				</HasPermission>
			}
			empty={
				<EmptyState object="stream" objects="streams" section={STREAMS} onAdd={() => showStreamDialog("new")} />
			}
		/>
	);
}

export default function Streams() {
	return (
		<>
			<PageHeader
				title={<T id="streams" />}
				description={<T id="streams.description" />}
				actions={
					<Button variant="outline" onClick={() => showHelpDialog("Streams")}>
						<IconHelp data-icon="inline-start" />
						<T id="help" />
					</Button>
				}
			/>
			<HasPermission section={STREAMS} permission={VIEW}>
				<StreamList />
			</HasPermission>
		</>
	);
}
