import type { User } from "src/api/backend";
import { describe, expect, it } from "vitest";
import { hiddenLocked, permissionChanges, setLevel, toFormValues, toUserPayload } from "./values";

const user: User = {
	id: 2,
	createdOn: "",
	modifiedOn: "",
	isDisabled: false,
	email: "alice@example.com",
	name: "Alice Example",
	nickname: "Alice",
	avatar: "",
	roles: [],
	permissions: {
		visibility: "user",
		proxyHosts: "hidden",
		redirectionHosts: "hidden",
		deadHosts: "hidden",
		streams: "hidden",
		accessLists: "hidden",
		certificates: "view",
	},
};

describe("user values", () => {
	it("holds the user and the seven permissions", () => {
		expect(toFormValues(user)).toEqual({
			name: "Alice Example",
			nickname: "Alice",
			email: "alice@example.com",
			isAdmin: false,
			isDisabled: false,
			permissions: {
				visibility: "user",
				proxyHosts: "hidden",
				redirectionHosts: "hidden",
				deadHosts: "hidden",
				streams: "hidden",
				accessLists: "hidden",
				certificates: "view",
			},
		});
	});

	it("sends roles and the disabled flag as the original does, and never for yourself", () => {
		const values = { ...toFormValues(user), isAdmin: true, isDisabled: true };
		const sent = { name: "Alice Example", nickname: "Alice", email: "alice@example.com" };
		expect(toUserPayload(values, 2, false)).toEqual({ id: 2, roles: ["admin"], isDisabled: true, ...sent });
		expect(toUserPayload({ ...values, isAdmin: false }, undefined, false)).toEqual({
			id: undefined,
			roles: [],
			isDisabled: true,
			...sent,
		});
		expect(toUserPayload(values, 2, true)).toEqual({ id: 2, ...sent });
	});

	it("shows proxy hosts' access lists and every host's certificates once they can be seen", () => {
		const { permissions } = toFormValues(user);
		const withProxies = setLevel({ ...permissions, certificates: "hidden" }, "proxyHosts", "view");
		expect(withProxies).toMatchObject({ proxyHosts: "view", accessLists: "view", certificates: "view" });
		expect(setLevel({ ...permissions, certificates: "hidden" }, "streams", "manage")).toMatchObject({
			accessLists: "hidden",
			certificates: "view",
		});
		expect(setLevel(withProxies, "proxyHosts", "hidden")).toMatchObject({ accessLists: "view" });
	});

	it("keeps Hidden off for what a visible section needs", () => {
		const { permissions } = toFormValues(user);
		expect(hiddenLocked(permissions, "accessLists")).toBe(false);
		expect(hiddenLocked(permissions, "certificates")).toBe(false);
		const withRedirections = { ...permissions, redirectionHosts: "view" as const };
		expect(hiddenLocked(withRedirections, "certificates")).toBe(true);
		expect(hiddenLocked(withRedirections, "accessLists")).toBe(false);
		expect(hiddenLocked({ ...permissions, proxyHosts: "manage" }, "accessLists")).toBe(true);
	});

	it("counts permissions that differ from a new user's", () => {
		const { permissions } = toFormValues(user);
		expect(permissionChanges(permissions, false)).toBe(6);
		expect(permissionChanges({ ...permissions, visibility: "all" }, true)).toBe(0);
	});
});
