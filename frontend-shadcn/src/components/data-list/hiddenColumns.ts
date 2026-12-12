import type { ColumnDef, VisibilityState } from "@tanstack/react-table";

const columnId = <T>(column: ColumnDef<T, any>) =>
	column.id ?? ("accessorKey" in column ? String(column.accessorKey) : undefined);

/** The columns this browser hid, leaving out ids of columns that are gone or can't be hidden. */
export function readHiddenColumns<T>(stored: string | null, columns: ColumnDef<T, any>[]): VisibilityState {
	const hideable = new Set(columns.filter((column) => column.enableHiding !== false).map(columnId));
	try {
		const ids: unknown = JSON.parse(stored ?? "[]");
		if (!Array.isArray(ids)) return {};
		return Object.fromEntries(ids.filter((id) => hideable.has(id)).map((id) => [id, false]));
	} catch {
		return {};
	}
}
