import type { AccessList, AccessListClient, AccessListItem } from "src/api/backend";

/**
 * The fields the Reference's popup sends. As there, users and rules hold the list as loaded until their rows
 * change, then the rows with a username or an address, the rules ending with the "all" rule.
 */
export interface AccessListValues {
	name: string;
	satisfyAny: boolean;
	passAuth: boolean;
	items: AccessListItem[];
	clients: AccessListClient[];
}

export const toFormValues = (list: AccessList): AccessListValues => ({
	name: list.name,
	satisfyAny: list.satisfyAny,
	passAuth: list.passAuth,
	items: list.items || [],
	clients: list.clients || [],
});

export const toPayload = (values: AccessListValues, id: number | undefined): AccessList =>
	({
		id,
		...values,
		items: values.items.map(({ username, password }) => ({ username, password })),
		clients: values.clients.map(({ directive, address }) => ({ directive, address })),
	}) as AccessList;

/** A locale key for what the Reference refuses before sending, or nothing. */
export function validate({ items, clients }: AccessListValues): string | undefined {
	if (items.length === 0 && clients.length === 0) return "error.access.at-least-one";
	const usernames = items.map(({ username }) => username);
	if (new Set(usernames).size !== usernames.length) return "error.access.duplicate-usernames";
}
