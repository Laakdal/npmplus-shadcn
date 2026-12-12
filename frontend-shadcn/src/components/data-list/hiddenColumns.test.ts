import type { ColumnDef } from "@tanstack/react-table";
import { describe, expect, it } from "vitest";
import { readHiddenColumns } from "./hiddenColumns";

type Row = { name: string; port: number };
const columns: ColumnDef<Row, any>[] = [
	{ id: "source", enableHiding: false },
	{ accessorKey: "name" },
	{ accessorKey: "port", enableHiding: false },
	{ id: "created" },
	{ id: "actions", enableHiding: false },
];

describe("readHiddenColumns", () => {
	it("hides the stored columns, found by id or accessor key", () => {
		expect(readHiddenColumns(JSON.stringify(["name", "created"]), columns)).toEqual({
			name: false,
			created: false,
		});
	});

	it("drops columns that can't be hidden, so Reset is never needed to bring them back", () => {
		expect(readHiddenColumns(JSON.stringify(["source", "port", "actions", "created"]), columns)).toEqual({
			created: false,
		});
	});

	it("drops columns that no longer exist and values that aren't ids", () => {
		expect(readHiddenColumns(JSON.stringify(["gone", 7, null, "name"]), columns)).toEqual({ name: false });
	});

	it("shows every column when nothing usable is stored", () => {
		expect(readHiddenColumns(null, columns)).toEqual({});
		expect(readHiddenColumns("not json", columns)).toEqual({});
		expect(readHiddenColumns(JSON.stringify({ name: false }), columns)).toEqual({});
	});
});
