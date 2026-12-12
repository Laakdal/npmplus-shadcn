import { IconChevronDown, IconChevronUp, IconSearch, IconSelector } from "@tabler/icons-react";
import {
	type CellContext,
	type ColumnDef,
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
import { Button } from "src/components/ui/button";
import { Checkbox } from "src/components/ui/checkbox";
import { Empty, EmptyTitle } from "src/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "src/components/ui/input-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "src/components/ui/table";
import { useIsMobile } from "src/hooks/use-mobile";
import { intl, T } from "src/locale";

/** Tick boxes for acting on several rows at once. Desktop only: phone cards have none. */
export interface Selection<T> {
	/** Stays the same when the list reloads, so a tick stays on its row */
	rowId: (row: T) => string;
	/** Names a row's tick box for screen readers */
	rowLabel: (row: T) => string;
	/** Names a number of rows, such as "9 Proxy Hosts" */
	countLabel: (count: number) => string;
	/** Buttons for the ticked rows. `keep` leaves only the given rows ticked, so `keep([])` clears. */
	actions: (rows: T[], keep: (rows: T[]) => void) => ReactNode;
}

interface Props<T> {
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
	selection?: Selection<T>;
	/** The texts the search box looks in. Without it there is no search box. */
	searchValues?: (row: T) => string[];
	actions?: ReactNode;
	/** Where this browser keeps the hidden columns. Without it there are no display options. */
	columnsKey?: string;
}

declare module "@tanstack/react-table" {
	interface ColumnMeta<TData extends RowData, TValue> {
		/** Locale key for the column's heading and its Display options entry. A column without one can't be hidden. */
		label?: string;
		/** Classes for the column's heading and cells */
		className?: string;
		selection?: Selection<TData>;
	}
}

function ColumnLabel<TData>({ column }: HeaderContext<TData, unknown>) {
	return <T id={column.columnDef.meta?.label ?? column.id} />;
}

const defaultColumn = { header: ColumnLabel };

const labelled = <TData,>(column: ColumnDef<TData, any>): ColumnDef<TData, any> =>
	column.meta?.label ? column : { ...column, enableHiding: false };

function SelectAllBox<T>({ table, column }: HeaderContext<T, unknown>) {
	const count = table.getFilteredRowModel().rows.length;
	const all = table.getIsAllRowsSelected();
	return (
		<Checkbox
			aria-label={intl.formatMessage(
				{ id: "list.select-all" },
				{ objects: column.columnDef.meta?.selection?.countLabel(count) },
			)}
			checked={all}
			indeterminate={!all && table.getFilteredSelectedRowModel().rows.length > 0}
			onCheckedChange={(checked) => table.toggleAllRowsSelected(checked)}
		/>
	);
}

function SelectRowBox<T>({ row, column }: CellContext<T, unknown>) {
	return (
		<Checkbox
			aria-label={intl.formatMessage(
				{ id: "list.select-row" },
				{ name: column.columnDef.meta?.selection?.rowLabel(row.original) },
			)}
			checked={row.getIsSelected()}
			onCheckedChange={(checked) => row.toggleSelected(checked)}
		/>
	);
}

const selectColumn = <T,>(selection: Selection<T>): ColumnDef<T, any> => ({
	id: "select",
	enableSorting: false,
	enableHiding: false,
	meta: { selection, className: "w-11 px-3.5 after:hidden" },
	header: SelectAllBox,
	cell: SelectRowBox,
});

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

function ColumnHeader<T>({ header }: { header: Header<T, unknown> }) {
	const label = flexRender(header.column.columnDef.header, header.getContext());
	const className = cn(head, header.column.columnDef.meta?.className);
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

export function DataList<T>({
	data,
	columns,
	groupBy,
	renderGroupLabel,
	renderCard,
	empty,
	summary,
	caption,
	selection: selectionProp,
	searchValues,
	actions,
	columnsKey,
}: Props<T>) {
	const isMobile = useIsMobile();
	const selection = isMobile ? undefined : selectionProp;
	const [sorting, setSorting] = useState<SortingState>([]);
	const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
	const [search, setSearch] = useState("");
	const listColumns = columns.map(labelled);
	const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(() =>
		columnsKey ? readHiddenColumns(localStorage.getItem(columnsKey), listColumns) : {},
	);
	const table = useReactTable<T>({
		data,
		columns: selection ? [selectColumn(selection), ...listColumns] : listColumns,
		defaultColumn,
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
		enableRowSelection: !!selection,
		onRowSelectionChange: setRowSelection,
		getRowId: selection && ((row) => selection.rowId(row)),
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
	const ticked = selection ? table.getFilteredSelectedRowModel().rows.map((row) => row.original) : [];
	const keep = (rows: T[]) => setRowSelection(Object.fromEntries(rows.map((row) => [selection?.rowId(row), true])));
	const selectionBar = selection && ticked.length > 0 && (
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
						<T id="list.select-all" data={{ objects: selection.countLabel(rows.length) }} />
					</Button>
				)}
			</div>
			<div className="flex items-center gap-2">{selection.actions(ticked, keep)}</div>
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
					<Table aria-label={caption} className="[&_tr]:border-divider">
						<TableHeader>
							{table.getHeaderGroups().map((headerGroup) => (
								<TableRow key={headerGroup.id} className="hover:bg-transparent">
									{headerGroup.headers.map((header) => (
										<ColumnHeader key={header.id} header={header} />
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
										<TableRow
											key={row.id}
											data-state={row.getIsSelected() ? "selected" : undefined}
											className="data-[state=selected]:bg-divider"
										>
											{row.getVisibleCells().map((cell) => (
												<TableCell
													key={cell.id}
													className={cn(
														"h-10 px-3 py-0",
														cell.column.columnDef.meta?.className,
													)}
												>
													{flexRender(cell.column.columnDef.cell, cell.getContext())}
												</TableCell>
											))}
										</TableRow>
									))}
								</Fragment>
							))}
						</TableBody>
					</Table>
				</div>
				<div data-slot="data-list-footer" className="border-t px-4 py-2">
					{footer}
				</div>
			</div>
		</>
	);
}
