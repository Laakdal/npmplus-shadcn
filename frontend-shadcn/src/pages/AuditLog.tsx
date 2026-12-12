import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import type { AuditLog as Event } from "src/api/backend";
import { AuditEvent, eventSubject, eventTitle } from "src/components/AuditEvent";
import { DataList } from "src/components/data-list/DataList";
import { RowActions } from "src/components/data-list/ObjectActions";
import type { ObjectType } from "src/components/data-list/objectType";
import { HasPermission } from "src/components/HasPermission";
import { Created } from "src/components/host/HostCells";
import { Loading } from "src/components/Loading";
import { PageHeader } from "src/components/layout/PageHeader";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Empty, EmptyHeader, EmptyTitle } from "src/components/ui/empty";
import { useLocaleState } from "src/context";
import { showEventDetailsDialog } from "src/dialogs/audit-log/EventDetailsDialog";
import { useAuditLogs } from "src/hooks";
import { formatDateTime, intl, T } from "src/locale";
import { ADMIN, VIEW } from "src/modules/Permissions";

/** Read only: events can be looked at, never changed. */
const events: ObjectType<Event> = {
	object: "auditlog",
	countKey: "auditlogs.count",
	queryKeys: ["audit-logs", "audit-log"],
	section: ADMIN,
	name: (event) => `${eventTitle(event)} ${eventSubject(event)}`,
	edit: (event) => showEventDetailsDialog(event.id),
	editLabel: "action.view-details",
};

const column = createColumnHelper<Event>();
const columns: ColumnDef<Event, any>[] = [
	column.accessor((event) => `${eventTitle(event)} ${eventSubject(event)}`, {
		id: "event",
		enableHiding: false,
		meta: { label: "column.event" },
		cell: ({ row }) => <AuditEvent event={row.original} />,
	}),
	column.accessor((event) => event.user?.name ?? "", {
		id: "user",
		meta: { label: "user" },
	}),
	column.accessor("createdOn", {
		meta: { label: "column.date" },
		cell: ({ row }) => <Created host={row.original} />,
	}),
];

function EventCard({ event }: { event: Event }) {
	const { locale } = useLocaleState();
	return (
		<div className="flex items-start justify-between gap-3">
			<div className="min-w-0 space-y-1">
				<AuditEvent event={event} />
				<p className="text-xs text-muted-foreground">
					{event.user?.name} · {formatDateTime(event.createdOn, locale)}
				</p>
			</div>
			<RowActions type={events} row={event} />
		</div>
	);
}

/** The Reference searches the object type, the action and the saved details. */
const searchValues = (event: Event) => [event.objectType, event.action, JSON.stringify(event.meta || {})];

function EventList() {
	const { data = [], isLoading, error } = useAuditLogs(["user"]);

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
			type={events}
			data={data}
			columns={columns}
			renderCard={(event) => <EventCard event={event} />}
			summary={intl.formatMessage(
				{ id: "auditlogs.summary" },
				{ count: data.length, b: (chunks) => <strong>{chunks}</strong> },
			)}
			caption={intl.formatMessage({ id: "auditlogs" })}
			columnsKey="npmplus-columns-audit-log"
			searchValues={searchValues}
			empty={
				<Empty>
					<EmptyHeader>
						<EmptyTitle>
							<T id="object.empty" tData={{ objects: "auditlogs" }} />
						</EmptyTitle>
					</EmptyHeader>
				</Empty>
			}
		/>
	);
}

export default function AuditLog() {
	return (
		<>
			<PageHeader title={<T id="auditlogs" />} description={<T id="auditlogs.description" />} />
			<HasPermission section={ADMIN} permission={VIEW}>
				<EventList />
			</HasPermission>
		</>
	);
}
