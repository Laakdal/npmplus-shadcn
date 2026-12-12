import { IconChevronDown, IconChevronUp, IconSelector } from "@tabler/icons-react";
import {
	type ColumnDef,
	flexRender,
	getCoreRowModel,
	getSortedRowModel,
	type Header,
	type Row,
	type SortingState,
	useReactTable,
} from "@tanstack/react-table";
import { Fragment, type ReactNode, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "src/components/ui/table";
import { useIsMobile } from "src/hooks/use-mobile";
import { T } from "src/locale";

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
}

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
	if (!header.column.getCanSort()) {
		return <TableHead className={head}>{label}</TableHead>;
	}
	const sorted = header.column.getIsSorted();
	const SortIcon = sorted === "asc" ? IconChevronUp : sorted === "desc" ? IconChevronDown : IconSelector;
	return (
		<TableHead
			className={head}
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
}: Props<T>) {
	const isMobile = useIsMobile();
	const [sorting, setSorting] = useState<SortingState>([]);
	const table = useReactTable({
		data,
		columns,
		state: { sorting },
		onSortingChange: setSorting,
		getCoreRowModel: getCoreRowModel(),
		getSortedRowModel: getSortedRowModel(),
	});

	if (data.length === 0) {
		return <div className="rounded-lg border bg-card">{empty}</div>;
	}

	const groups = groupRows(table.getRowModel().rows, groupBy);
	const groupLabel = (key: string) => renderGroupLabel?.(key) ?? key;
	const summaryLine = summary && (
		<p className="text-sm/[21px] text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground">
			{summary}
		</p>
	);
	const footer = (
		<p className="text-[13px]/[15px] text-muted-foreground">
			<T id="list.showing" data={{ from: 1, to: data.length, total: data.length }} />
		</p>
	);

	if (isMobile) {
		return (
			<div className="space-y-4">
				{summaryLine}
				{groups.map(([key, rows]) => (
					<section key={key} className="space-y-2">
						{groupBy && <h2 className="text-xs font-medium text-muted-foreground">{groupLabel(key)}</h2>}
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
		);
	}

	return (
		<div data-slot="data-list" className="overflow-hidden rounded-lg border shadow-xs">
			{summaryLine && <div className="px-4 py-2">{summaryLine}</div>}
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
								{groupBy && (
									<TableRow className="hover:bg-transparent">
										<th
											scope="rowgroup"
											colSpan={columns.length}
											className="px-3 py-2 text-left text-xs font-medium text-muted-foreground"
										>
											{groupLabel(key)}
										</th>
									</TableRow>
								)}
								{rows.map((row) => (
									<TableRow key={row.id}>
										{row.getVisibleCells().map((cell) => (
											<TableCell key={cell.id} className="h-10 px-3 py-0">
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
	);
}
