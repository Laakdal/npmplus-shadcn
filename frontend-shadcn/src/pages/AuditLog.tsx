import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { cn } from "cn";
import { format, parseISO } from "date-fns";
import type { ReactNode } from "react";
import type { AuditLog as Event } from "src/api/backend";
import { eventIcons, eventSubject, eventTitle } from "src/components/AuditEvent";
import { DataList } from "src/components/data-list/DataList";
import type { ObjectType } from "src/components/data-list/objectType";
import { HasPermission } from "src/components/HasPermission";
import { Loading } from "src/components/Loading";
import { PageHeader } from "src/components/layout/PageHeader";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Button } from "src/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "src/components/ui/collapsible";
import { Empty, EmptyHeader, EmptyTitle } from "src/components/ui/empty";
import { useLocaleState } from "src/context";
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
};

const actionColours: Record<string, string> = {
	created: "bg-green-500",
	enabled: "bg-teal-500",
	updated: "bg-blue-500",
	renewed: "bg-violet-500",
	disabled: "bg-amber-500",
	deleted: "bg-red-500",
};

/** Cloudflare's log time: a coloured bar, the time in monospace and the time zone in grey */
function Timestamp({ event }: { event: Event }) {
	const date = parseISO(event.createdOn);
	return (
		<span className="flex items-center gap-2 font-mono text-sm/[21px] whitespace-nowrap">
			<span
				aria-hidden
				className={cn("h-4.75 w-1 shrink-0 rounded-full", actionColours[event.action] ?? "bg-muted-foreground")}
			/>
			<span>{format(date, "yyyy-MM-dd HH:mm:ss")}</span>
			<span className="text-muted-foreground">{format(date, "O")}</span>
		</span>
	);
}

function Pill({ children }: { children: ReactNode }) {
	return (
		<span className="inline-flex h-5.5 items-center rounded-full border border-field-edge px-2 text-xs/4 font-medium whitespace-nowrap">
			{children}
		</span>
	);
}

const actionLabel = (action: string) => intl.formatMessage({ id: `auditlog.action.${action}`, defaultMessage: action });

function ObjectName({ event }: { event: Event }) {
	const ObjectIcon = eventIcons[event.objectType];
	return (
		<span className="inline-flex items-center gap-1.5 whitespace-nowrap">
			{ObjectIcon && <ObjectIcon aria-hidden className="size-4 text-muted-foreground" />}
			<T id={event.objectType} />
		</span>
	);
}

function EventDetails({ event, className }: { event: Event; className?: string }) {
	const { locale } = useLocaleState();
	return (
		<div className={cn("space-y-3 border-t border-divider bg-fold py-4 pr-4 pl-14", className)}>
			<p className="text-sm text-muted-foreground">
				{eventTitle(event)} · {event.user?.name} · {formatDateTime(event.createdOn, locale)}
			</p>
			<pre className="max-h-96 overflow-auto rounded-lg border border-divider bg-card p-3 font-mono text-xs/5">
				{JSON.stringify(event.meta, null, 2)}
			</pre>
		</div>
	);
}

const column = createColumnHelper<Event>();
const columns: ColumnDef<Event, any>[] = [
	column.accessor("createdOn", {
		enableHiding: false,
		meta: { label: "column.timestamp", className: "h-11 w-64" },
		cell: ({ row }) => <Timestamp event={row.original} />,
	}),
	column.accessor((event) => actionLabel(event.action), {
		id: "action",
		meta: { label: "column.action" },
		cell: ({ getValue }) => <Pill>{getValue()}</Pill>,
	}),
	column.accessor((event) => intl.formatMessage({ id: event.objectType, defaultMessage: event.objectType }), {
		id: "object",
		meta: { label: "column.object" },
		cell: ({ row }) => <ObjectName event={row.original} />,
	}),
	column.accessor(eventSubject, {
		id: "subject",
		meta: { label: "column.name" },
		cell: ({ getValue }) => <span className="block max-w-80 truncate font-mono text-xs/4">{getValue()}</span>,
	}),
	column.accessor((event) => event.user?.name ?? "", {
		id: "user",
		meta: { label: "user" },
	}),
];

function EventCard({ event }: { event: Event }) {
	return (
		<Collapsible className="space-y-2">
			<div className="flex items-center justify-between gap-3">
				<Timestamp event={event} />
				<Pill>{actionLabel(event.action)}</Pill>
			</div>
			<div className="flex items-center justify-between gap-3 text-sm">
				<span className="min-w-0 space-y-1">
					<ObjectName event={event} />
					<span className="block truncate font-mono text-xs text-muted-foreground">
						{eventSubject(event)}
					</span>
				</span>
				<CollapsibleTrigger render={<Button variant="ghost" />}>
					<T id="action.view-details" />
				</CollapsibleTrigger>
			</div>
			<CollapsibleContent className="-mx-4 -mb-4">
				<EventDetails event={event} className="pl-4" />
			</CollapsibleContent>
		</Collapsible>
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
			renderExpanded={(event) => <EventDetails event={event} />}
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
