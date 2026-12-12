import { IconAdjustmentsHorizontal } from "@tabler/icons-react";
import { type Column, flexRender, type HeaderContext, type Table } from "@tanstack/react-table";
import { cn } from "cn";
import { Button } from "src/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuTrigger,
} from "src/components/ui/dropdown-menu";
import { T } from "src/locale";

/** Cloudflare's display options: show or hide each column that may be hidden. */
export function DisplayOptions<T>({ table }: { table: Table<T> }) {
	const columns = table.getAllLeafColumns().filter((column) => column.getCanHide());
	const changed = columns.some((column) => !column.getIsVisible());
	// A hidden column has no header, so its name comes from its definition alone.
	const name = (column: Column<T, unknown>) =>
		flexRender(column.columnDef.header, { table, column } as HeaderContext<T, unknown>);
	return (
		<DropdownMenu>
			<DropdownMenuTrigger render={<Button variant="outline" className={cn(changed && "text-destructive")} />}>
				<IconAdjustmentsHorizontal data-icon="inline-start" />
				<T id="list.display-options" />
				{changed && (
					<span className="sr-only">
						<T id="list.display-options-changed" />
					</span>
				)}
			</DropdownMenuTrigger>
			<DropdownMenuContent align="center" className="w-auto">
				<DropdownMenuGroup>
					<div className="flex items-center justify-between gap-3">
						<DropdownMenuLabel>
							<T id="list.columns" />
						</DropdownMenuLabel>
						<DropdownMenuItem
							disabled={!changed}
							closeOnClick={false}
							onClick={() => table.resetColumnVisibility(true)}
							className="h-6.5 px-2 py-0 text-xs font-medium"
						>
							<T id="list.reset" />
						</DropdownMenuItem>
					</div>
					{columns.map((column) => (
						<DropdownMenuCheckboxItem
							key={column.id}
							checked={column.getIsVisible()}
							closeOnClick={false}
							onCheckedChange={(visible) => column.toggleVisibility(visible)}
						>
							{name(column)}
						</DropdownMenuCheckboxItem>
					))}
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
