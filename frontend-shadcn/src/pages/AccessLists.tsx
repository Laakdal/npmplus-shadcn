import { IconHelp, IconPlus } from "@tabler/icons-react";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { type AccessList, deleteAccessList } from "src/api/backend";
import { DataList } from "src/components/data-list/DataList";
import { RowActions } from "src/components/data-list/ObjectActions";
import type { ObjectType } from "src/components/data-list/objectType";
import { EmptyState } from "src/components/EmptyState";
import { HasPermission } from "src/components/HasPermission";
import { Created } from "src/components/host/HostCells";
import { Loading } from "src/components/Loading";
import { PageHeader } from "src/components/layout/PageHeader";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Button } from "src/components/ui/button";
import { useLocaleState } from "src/context";
import { showAccessListDialog } from "src/dialogs/access-list/AccessListDialog";
import { showHelpDialog } from "src/dialogs/HelpDialog";
import { useAccessLists } from "src/hooks";
import { formatDateTime, intl, T } from "src/locale";
import { ACCESS_LISTS, MANAGE, VIEW } from "src/modules/Permissions";

/** A saved list, as the API returns it with its users and rules. */
type Row = AccessList & Required<Pick<AccessList, "id" | "createdOn" | "items" | "clients">>;

const counts = (list: Row) =>
	intl.formatMessage({ id: "access-list.counts" }, { users: list.items.length, rules: list.clients.length });

const accessLists: ObjectType<Row> = {
	object: "access-list",
	countKey: "access-lists.count",
	queryKeys: ["access-lists", "access-list"],
	section: ACCESS_LISTS,
	name: (list) => list.name,
	detail: counts,
	remove: (list) => deleteAccessList(list.id),
	edit: (list) => showAccessListDialog(list.id),
};

const usersLabel = (list: Row) => intl.formatMessage({ id: "access-list.auth-count" }, { count: list.items.length });
const rulesLabel = (list: Row) =>
	intl.formatMessage({ id: "access-list.access-count" }, { count: list.clients.length });
const satisfyLabel = (list: Row) =>
	intl.formatMessage({ id: list.satisfyAny ? "column.satisfy-any" : "column.satisfy-all" });
const hostsLabel = (list: Row) => intl.formatMessage({ id: "proxy-hosts.count" }, { count: list.proxyHostCount ?? 0 });

const column = createColumnHelper<Row>();
const columns: ColumnDef<Row, any>[] = [
	column.accessor("name", { enableHiding: false, meta: { label: "column.name" } }),
	column.accessor((list) => list.items.length, {
		id: "items",
		meta: { label: "column.authorization" },
		cell: ({ row }) => usersLabel(row.original),
	}),
	column.accessor((list) => list.clients.length, {
		id: "clients",
		meta: { label: "column.access" },
		cell: ({ row }) => rulesLabel(row.original),
	}),
	column.accessor("satisfyAny", { meta: { label: "column.satisfy" }, cell: ({ row }) => satisfyLabel(row.original) }),
	column.accessor((list) => list.proxyHostCount ?? 0, {
		id: "proxyHostCount",
		meta: { label: "proxy-hosts" },
		cell: ({ row }) => hostsLabel(row.original),
	}),
	column.accessor("createdOn", {
		meta: { label: "column.created" },
		cell: ({ row }) => <Created host={row.original} />,
	}),
];

function ListCard({ list }: { list: Row }) {
	const { locale } = useLocaleState();
	return (
		<div className="space-y-3">
			<div className="space-y-1">
				<p className="font-medium">{list.name}</p>
				<p className="text-xs text-muted-foreground">
					<T id="created-on" data={{ date: formatDateTime(list.createdOn, locale) }} />
				</p>
			</div>
			<div className="flex items-start justify-between gap-3">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
					<span>{usersLabel(list)}</span>
					<span>{rulesLabel(list)}</span>
					<span>{satisfyLabel(list)}</span>
					<span>{hostsLabel(list)}</span>
				</div>
				<RowActions type={accessLists} row={list} />
			</div>
		</div>
	);
}

function AccessListList() {
	const { data = [], isLoading, error } = useAccessLists(["owner", "items", "clients"]);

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
			type={accessLists}
			data={data as Row[]}
			columns={columns}
			renderCard={(list) => <ListCard list={list} />}
			summary={intl.formatMessage(
				{ id: "access-lists.summary" },
				{ count: data.length, b: (chunks) => <strong>{chunks}</strong> },
			)}
			caption={intl.formatMessage({ id: "access-lists" })}
			columnsKey="npmplus-columns-access-lists"
			searchValues={(list) => [list.name]}
			actions={
				<HasPermission section={ACCESS_LISTS} permission={MANAGE} hideError>
					<Button onClick={() => showAccessListDialog("new")}>
						<IconPlus data-icon="inline-start" />
						<T id="object.add" tData={{ object: "access-list" }} />
					</Button>
				</HasPermission>
			}
			empty={
				<EmptyState
					object="access-list"
					objects="access-lists"
					section={ACCESS_LISTS}
					onAdd={() => showAccessListDialog("new")}
				/>
			}
		/>
	);
}

export default function AccessLists() {
	return (
		<>
			<PageHeader
				title={<T id="access-lists" />}
				description={<T id="access-lists.description" />}
				actions={
					<Button variant="outline" onClick={() => showHelpDialog("AccessLists")}>
						<IconHelp data-icon="inline-start" />
						<T id="help" />
					</Button>
				}
			/>
			<HasPermission section={ACCESS_LISTS} permission={VIEW}>
				<AccessListList />
			</HasPermission>
		</>
	);
}
