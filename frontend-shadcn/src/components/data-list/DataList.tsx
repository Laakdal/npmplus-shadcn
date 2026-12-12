import { IconChevronDown, IconChevronRight, IconChevronUp, IconSearch, IconSelector } from "@tabler/icons-react";
import {
	type CellContext,
	type ColumnDef,
	type DisplayColumnDef,
	type FilterFn,
	flexRender,
	getCoreRowModel,
	getFilteredRowModel,
	getSortedRowModel,
	type Header,
	type HeaderContext,
	type Row,
	type RowData,
	type RowSelectionState,
	type SortingState,
	useReactTable,
	type VisibilityState,
} from "@tanstack/react-table";
import { cn } from "cn";
import { Fragment, type ReactNode, useState } from "react";
import { DisplayOptions } from "src/components/data-list/DisplayOptions";
import { readHiddenColumns } from "src/components/data-list/hiddenColumns";
import { BulkActions, RowActions } from "src/components/data-list/ObjectActions";
import { countLabel, type ListRow, type ObjectType } from "src/components/data-list/objectType";
import { Button } from "src/components/ui/button";
import { Checkbox } from "src/components/ui/checkbox";
import { Empty, EmptyTitle } from "src/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "src/components/ui/input-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "src/components/ui/table";
import { useUser } from "src/hooks";
import { useIsMobile } from "src/hooks/use-mobile";
import { intl, T } from "src/locale";
import { hasPermission, MANAGE } from "src/modules/Permissions";

interface Props<T> {
	/** Drives the row menu and, for users who may manage it, tick boxes and bulk actions on the desktop table */
	type: ObjectType<T>;
	data: T[];
	columns: ColumnDef<T, any>[];
	groupBy?: (row: T) => string;
	renderGroupLabel?: (key: string) => ReactNode;
	/** Shown instead of a table row on phones */
	renderCard: (row: T) => ReactNode;
	empty: ReactNode;
	/** A line above the list, such as how many there are. Bold text stands out. */
	summary?: ReactNode;
	/** Names the list for screen readers */
	caption: string;
	/** The texts the search box looks in. Without it there is no search box. */
	searchValues?: (row: T) => string[];
	actions?: ReactNode;
	/** Where this browser keeps the hidden columns. Without it there are no display options. */
	columnsKey?: string;
	/** Rows open below themselves to show this, with a chevron in front, as Cloudflare's logs do */
	renderExpanded?: (row: T) => ReactNode;
	/** "log" draws Cloudflare's log table: one frame, a grey header without sorting, and the count above it */
	look?: "list" | "log";
}

declare module "@tanstack/react-table" {
	interface ColumnMeta<TData extends RowData, TValue> {
		/** Locale key for the column's heading and its Display options entry. A column without one can't be hidden. */
		label?: string;
		/** Classes for the column's heading and cells */
		className?: string;
	}

	interface TableMeta<TData extends RowData> {
		type?: ObjectType<TData>;
		expanded?: Set<string>;
		toggleExpanded?: (id: string) => void;
	}
}

function ColumnLabel<TData>({ column }: HeaderContext<TData, unknown>) {
	const label = column.columnDef.meta?.label;
	return label && <T id={label} />;
}

const defaultColumn = { header: ColumnLabel };

const labelled = <TData,>(column: ColumnDef<TData, any>): ColumnDef<TData, any> =>
	column.meta?.label ? column : { ...column, enableHiding: false };

function SelectAllBox<T>({ table }: HeaderContext<T, unknown>) {
	const count = table.getFilteredRowModel().rows.length;
	const all = table.getIsAllRowsSelected();
	const type = table.options.meta?.type;
	return (
		<Checkbox
			aria-label={intl.formatMessage({ id: "list.select-all" }, { objects: type && countLabel(type, count) })}
			checked={all}
			indeterminate={!all && table.getFilteredSelectedRowModel().rows.length > 0}
			onCheckedChange={(checked) => table.toggleAllRowsSelected(checked)}
		/>
	);
}

function SelectRowBox<T>({ row, table }: CellContext<T, unknown>) {
	return (
		<Checkbox
			aria-label={intl.formatMessage(
				{ id: "list.select-row" },
				{ name: table.options.meta?.type?.name(row.original) },
			)}
			checked={row.getIsSelected()}
			onCheckedChange={(checked) => row.toggleSelected(checked)}
		/>
	);
}

const selectColumn: DisplayColumnDef<any, any> = {
	id: "select",
	enableSorting: false,
	enableHiding: false,
	meta: { className: "w-11 px-3.5 after:hidden" },
	header: SelectAllBox,
	cell: SelectRowBox,
};

function ExpandCell<T>({ row, table }: CellContext<T, unknown>) {
	const open = table.options.meta?.expanded?.has(row.id);
	return (
		<button
			type="button"
			aria-expanded={open}
			aria-label={intl.formatMessage({ id: "action.view-details" })}
			onClick={() => table.options.meta?.toggleExpanded?.(row.id)}
			className="flex size-6.5 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<IconChevronRight className={cn("size-4 transition-transform duration-150", open && "rotate-90")} />
		</button>
	);
}

const expandColumn: DisplayColumnDef<any, any> = {
	id: "expand",
	enableSorting: false,
	enableHiding: false,
	meta: { className: "w-[35px] py-0 pr-0 pl-2" },
	header: () => null,
	cell: ExpandCell,
};

function ActionsLabel() {
	return (
		<span className="sr-only">
			<T id="column.actions" />
		</span>
	);
}

function RowActionsCell<T extends ListRow>({ row, table }: CellContext<T, unknown>) {
	const type = table.options.meta?.type;
	return type && <RowActions type={type} row={row.original} />;
}

const actionsColumn: DisplayColumnDef<any, any> = {
	id: "actions",
	enableHiding: false,
	header: ActionsLabel,
	cell: RowActionsCell,
};

const matchesSearch =
	<T,>(searchValues?: (row: T) => string[]): FilterFn<T> =>
	(row, _columnId, search: string) => {
		const text = search.toLowerCase().trim();
		return !searchValues || searchValues(row.original).some((value) => value.toLowerCase().includes(text));
	};

function groupRows<T>(rows: Row<T>[], groupBy?: (row: T) => string): [string, Row<T>[]][] {
	if (!groupBy) return [["", rows]];
	const groups = new Map<string, Row<T>[]>();
	for (const row of rows) {
		const key = groupBy(row.original);
		groups.set(key, [...(groups.get(key) ?? []), row]);
	}
	return [...groups].sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)));
}

const head =
	"relative px-3 font-semibold after:absolute after:top-1/2 after:right-1 after:h-5 after:w-0.5 after:-translate-y-1/2 after:bg-divider last:after:hidden";

const logHead = "h-11 bg-background px-3 py-2 text-[13px]/5 font-medium text-muted-foreground";

function ColumnHeader<T>({ header, log }: { header: Header<T, unknown>; log: boolean }) {
	const label = flexRender(header.column.columnDef.header, header.getContext());
	const className = cn(log ? logHead : head, header.column.columnDef.meta?.className);
	if (!header.column.getCanSort()) {
		return <TableHead className={className}>{label}</TableHead>;
	}
	const sorted = header.column.getIsSorted();
	const SortIcon = sorted === "asc" ? IconChevronUp : sorted === "desc" ? IconChevronDown : IconSelector;
	return (
		<TableHead
			className={className}
			aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
		>
			<button
				type="button"
				onClick={header.column.getToggleSortingHandler()}
				className="inline-flex items-center gap-1 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				{label}
				<SortIcon aria-hidden className={sorted ? "size-3.5" : "size-4 text-muted-foreground"} />
			</button>
		</TableHead>
	);
}

export function DataList<T extends ListRow>({
	type,
	data,
	columns,
	groupBy,
	renderGroupLabel,
	renderCard,
	empty,
	summary,
	caption,
	searchValues,
	actions,
	columnsKey,
	renderExpanded,
	look = "list",
}: Props<T>) {
	const log = look === "log";
	const isMobile = useIsMobile();
	const { data: user } = useUser("me");
	const selectable =
		!isMobile &&
		Boolean(type.toggle || type.remove) &&
		hasPermission(type.section, MANAGE, user?.permissions, user?.roles);
	const [sorting, setSorting] = useState<SortingState>([]);
	const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
	const [search, setSearch] = useState("");
	const listColumns = columns.map(labelled);
	const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(() =>
		columnsKey ? readHiddenColumns(localStorage.getItem(columnsKey), listColumns) : {},
	);
	const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
	const toggleExpanded = (id: string) =>
		setExpanded((current) => {
			const next = new Set(current);
			if (!next.delete(id)) next.add(id);
			return next;
		});
	const hasActions = Boolean(type.edit || type.menuItems || type.clone || type.toggle || type.remove);
	const table = useReactTable<T>({
		data,
		columns: [
			...(renderExpanded ? [expandColumn] : []),
			...(selectable ? [selectColumn] : []),
			...listColumns,
			...(hasActions ? [actionsColumn] : []),
		],
		defaultColumn,
		meta: { type, expanded, toggleExpanded },
		enableSorting: !log,
		state: { sorting, rowSelection, columnVisibility, globalFilter: search },
		onSortingChange: setSorting,
		onColumnVisibilityChange: (updater) => {
			const next = typeof updater === "function" ? updater(columnVisibility) : updater;
			setColumnVisibility(next);
			if (columnsKey) {
				const hidden = Object.keys(next).filter((id) => next[id] === false);
				localStorage.setItem(columnsKey, JSON.stringify(hidden));
			}
		},
		enableRowSelection: selectable,
		onRowSelectionChange: setRowSelection,
		getRowId: (row) => String(row.id),
		globalFilterFn: matchesSearch(searchValues),
		getColumnCanGlobalFilter: () => true,
		getCoreRowModel: getCoreRowModel(),
		getFilteredRowModel: getFilteredRowModel(),
		getSortedRowModel: getSortedRowModel(),
	});

	if (data.length === 0) {
		return <div className="rounded-lg border bg-card">{empty}</div>;
	}

	const toolbar = (
		<div className="mb-6 flex flex-wrap items-center gap-2">
			{searchValues && (
				<InputGroup className="w-full max-w-125">
					<InputGroupAddon>
						<IconSearch />
					</InputGroupAddon>
					<InputGroupInput
						type="search"
						autoComplete="off"
						aria-label={intl.formatMessage({ id: "search" })}
						placeholder={intl.formatMessage({ id: "search" })}
						value={search}
						onChange={(event) => setSearch(event.target.value)}
					/>
				</InputGroup>
			)}
			{columnsKey && !isMobile && <DisplayOptions table={table} />}
			{actions}
		</div>
	);

	const rows = table.getRowModel().rows;
	if (rows.length === 0) {
		return (
			<>
				{toolbar}
				<div className="rounded-lg border bg-card">
					<Empty>
						<EmptyTitle>
							<T id="empty-search" />
						</EmptyTitle>
					</Empty>
				</div>
			</>
		);
	}

	const grouped = groupBy && rows.some((row) => groupBy(row.original) !== "") ? groupBy : undefined;
	const groups = groupRows(rows, grouped);
	const groupLabel = (key: string) => renderGroupLabel?.(key) ?? key;
	const summaryLine = summary && (
		<p className="text-sm/[21px] text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground">
			{summary}
		</p>
	);
	const ticked = selectable ? table.getFilteredSelectedRowModel().rows.map((row) => row.original) : [];
	const keep = (kept: T[]) => setRowSelection(Object.fromEntries(kept.map((row) => [String(row.id), true])));
	const selectionBar = ticked.length > 0 && (
		<div className="flex flex-wrap items-center justify-between gap-3 px-1">
			<div className="flex items-center gap-3">
				<p className="text-sm/[21px]">
					<T id="list.selected" data={{ count: ticked.length, total: rows.length }} />
				</p>
				<Button variant="ghost" onClick={() => keep([])}>
					<T id="list.clear-selection" />
				</Button>
				{ticked.length < rows.length && (
					<Button variant="ghost" onClick={() => table.toggleAllRowsSelected(true)}>
						<T id="list.select-all" data={{ objects: countLabel(type, rows.length) }} />
					</Button>
				)}
			</div>
			<div className="flex items-center gap-2">
				<BulkActions type={type} rows={ticked} keep={keep} />
			</div>
		</div>
	);
	const footer = (
		<p className="text-[13px]/[15px] text-muted-foreground">
			<T id="list.showing" data={{ from: 1, to: rows.length, total: rows.length }} />
		</p>
	);

	if (isMobile) {
		return (
			<>
				{toolbar}
				<div className="space-y-4">
					{summaryLine}
					{groups.map(([key, rows]) => (
						<section key={key} className="space-y-2">
							{grouped && (
								<h2 className="text-xs font-medium text-muted-foreground">{groupLabel(key)}</h2>
							)}
							<ul aria-label={caption} className="space-y-2">
								{rows.map((row) => (
									<li key={row.id} className="rounded-lg border bg-card p-4">
										{renderCard(row.original)}
									</li>
								))}
							</ul>
						</section>
					))}
					{footer}
				</div>
			</>
		);
	}

	const tableElement = (
		<Table aria-label={caption} className={log ? "[&_tr]:border-field-edge" : "[&_tr]:border-divider"}>
			<TableHeader>
				{table.getHeaderGroups().map((headerGroup) => (
					<TableRow key={headerGroup.id} className="hover:bg-transparent">
						{headerGroup.headers.map((header) => (
							<ColumnHeader key={header.id} header={header} log={log} />
						))}
					</TableRow>
				))}
			</TableHeader>
			<TableBody>
				{groups.map(([key, rows]) => (
					<Fragment key={key}>
						{grouped && (
							<TableRow className="hover:bg-transparent">
								<th
									scope="rowgroup"
									colSpan={table.getVisibleLeafColumns().length}
									className="px-3 py-2 text-left text-xs font-medium text-muted-foreground"
								>
									{groupLabel(key)}
								</th>
							</TableRow>
						)}
						{rows.map((row) => (
							<Fragment key={row.id}>
								<TableRow
									data-state={row.getIsSelected() ? "selected" : undefined}
									className={cn(
										"data-[state=selected]:bg-divider",
										log &&
											"hover:bg-background has-aria-expanded:bg-transparent has-aria-expanded:hover:bg-background",
									)}
									onClick={
										renderExpanded &&
										((event) => {
											if (!(event.target as HTMLElement).closest("button, a, input"))
												toggleExpanded(row.id);
										})
									}
								>
									{row.getVisibleCells().map((cell) => (
										<TableCell
											key={cell.id}
											className={cn(
												log ? "h-11 px-3 py-2 leading-[21px]" : "h-10 px-3 py-0",
												cell.column.columnDef.meta?.className,
											)}
										>
											{flexRender(cell.column.columnDef.cell, cell.getContext())}
										</TableCell>
									))}
								</TableRow>
								{renderExpanded && expanded.has(row.id) && (
									<TableRow className="hover:bg-transparent">
										<TableCell
											colSpan={row.getVisibleCells().length}
											className="p-0 whitespace-normal"
										>
											{renderExpanded(row.original)}
										</TableCell>
									</TableRow>
								)}
							</Fragment>
						))}
					</Fragment>
				))}
			</TableBody>
		</Table>
	);

	if (log) {
		return (
			<>
				{toolbar}
				<div className="space-y-3">
					{summaryLine}
					<div
						data-slot="data-list"
						className="overflow-hidden rounded-lg bg-card shadow-xs ring-1 ring-field-edge"
					>
						{tableElement}
					</div>
				</div>
			</>
		);
	}

	return (
		<>
			{toolbar}
			<div data-slot="data-list" className="overflow-hidden rounded-lg border shadow-xs">
				{(summaryLine || selectionBar) && (
					<div className="flex flex-col gap-2 px-4 py-2">
						{summaryLine}
						{selectionBar}
					</div>
				)}
				<div data-slot="data-list-table" className="rounded-t-lg bg-card ring-1 ring-border">
					{tableElement}
				</div>
				<div data-slot="data-list-footer" className="border-t px-4 py-2">
					{footer}
				</div>
			</div>
		</>
	);
}
