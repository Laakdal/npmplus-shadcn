import type { AccessList } from "src/api/backend";
import { describe, expect, it } from "vitest";
import { toFormValues, toPayload, validate } from "./values";

const saved: AccessList = {
	id: 4,
	createdOn: "2026-12-01 10:00:00",
	modifiedOn: "2026-12-01 10:00:00",
	ownerUserId: 1,
	name: "Family",
	meta: {},
	satisfyAny: true,
	passAuth: false,
	proxyHostCount: 2,
	items: [{ id: 9, accessListId: 4, username: "family", password: "", hint: "s*****" }],
	clients: [{ id: 3, accessListId: 4, directive: "allow", address: "10.0.0.0/24" }],
};

describe("access list values", () => {
	it("hold the five fields the original's popup sends", () => {
		expect(toFormValues(saved)).toEqual({
			name: "Family",
			satisfyAny: true,
			passAuth: false,
			items: saved.items,
			clients: saved.clients,
		});
	});

	it("send users as username and password, and rules as directive and address", () => {
		expect(toPayload(toFormValues(saved), 4)).toEqual({
			id: 4,
			name: "Family",
			satisfyAny: true,
			passAuth: false,
			items: [{ username: "family", password: "" }],
			clients: [{ directive: "allow", address: "10.0.0.0/24" }],
		});
	});

	it("start a new list empty, with both options off", () => {
		expect(toFormValues({ name: "", satisfyAny: false, passAuth: false, meta: {}, ownerUserId: 0 })).toEqual({
			name: "",
			satisfyAny: false,
			passAuth: false,
			items: [],
			clients: [],
		});
	});

	it("refuse a list with no users and no rules, and a username given twice", () => {
		const values = toFormValues(saved);
		expect(validate({ ...values, items: [], clients: [] })).toBe("error.access.at-least-one");
		expect(validate({ ...values, items: [...values.items, { username: "family", password: "x" }] })).toBe(
			"error.access.duplicate-usernames",
		);
		expect(validate(values)).toBeUndefined();
	});
});
