import { IconAdjustmentsHorizontal } from "@tabler/icons-react";
import type { RowData, Table } from "@tanstack/react-table";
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

declare module "@tanstack/react-table" {
	interface ColumnMeta<TData extends RowData, TValue> {
		label?: string;
	}
}

export function DisplayOptions<T>({ table }: { table: Table<T> }) {
	const columns = table.getAllLeafColumns().filter((column) => column.getCanHide());
	const changed = columns.some((column) => !column.getIsVisible());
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
							<T id={column.columnDef.meta?.label ?? column.id} />
						</DropdownMenuCheckboxItem>
					))}
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
