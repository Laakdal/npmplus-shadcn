import { describe, expect, it } from "vitest";
import { runner } from "./objectType";

describe("runner", () => {
	it("calls each row one at a time, in order", async () => {
		const log: string[] = [];
		const call = async (row: string) => {
			log.push(`start ${row}`);
			await Promise.resolve();
			log.push(`end ${row}`);
		};
		expect(await runner(["a", "b"], call)()).toEqual({ done: 2, failed: [], error: undefined });
		expect(log).toEqual(["start a", "end a", "start b", "end b"]);
	});

	it("carries on past a failure, and reports the failed rows and the first error", async () => {
		const first = new Error("first");
		const errors: Record<string, Error> = { b: first, d: new Error("second") };
		const call = async (row: string) => {
			if (errors[row]) throw errors[row];
		};
		expect(await runner(["a", "b", "c", "d"], call)()).toEqual({ done: 2, failed: ["b", "d"], error: first });
	});

	it("retries only the rows that failed last time", async () => {
		const calls: string[] = [];
		let broken = true;
		const call = async (row: string) => {
			calls.push(row);
			if (row === "b" && broken) throw new Error("busy");
		};
		const run = runner(["a", "b", "c"], call);
		expect(await run()).toMatchObject({ done: 2, failed: ["b"] });
		broken = false;
		expect(await run()).toEqual({ done: 1, failed: [], error: undefined });
		expect(calls).toEqual(["a", "b", "c", "b"]);
	});
});
