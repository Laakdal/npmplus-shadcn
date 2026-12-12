import type { ReactNode } from "react";
import { intl } from "src/locale";
import type { Section } from "src/modules/Permissions";

/** A row of a shared list. Hosts and streams can be enabled and disabled; certificates can't. */
export interface ListRow {
	id: number;
	enabled?: boolean;
}

/** What the shared list needs to know about one kind of object, such as proxy hosts. */
export interface ObjectType<T> {
	/** Locale key for one, such as "proxy-host" */
	object: string;
	/** Locale key that takes a count, such as "proxy-hosts.count" */
	countKey: string;
	/** React Query keys refreshed after a change, such as ["proxy-hosts", "proxy-host"] */
	queryKeys: string[];
	section: Section;
	/** Names a row in its tick box and in delete popups */
	name: (row: T) => string;
	/** A second line under the name in the delete popup */
	detail?: (row: T) => string;
	/** Without it, rows have no Enable or Disable */
	toggle?: (row: T, enabled: boolean) => Promise<unknown>;
	/** Rows without Enable or Disable, such as the signed-in user */
	canToggle?: (row: T) => boolean;
	/** Without it, rows have no Delete, and without this and toggle, the list has no tick boxes */
	remove?: (row: T) => Promise<unknown>;
	edit?: (row: T) => void;
	/** Locale key for the button that calls edit, when it only shows the row, such as "action.view-details" */
	editLabel?: string;
	/** Rows without Edit, such as certificates from Let's Encrypt */
	canEdit?: (row: T) => boolean;
	/** Rows without Delete, such as certificates still in use */
	canDelete?: (row: T) => boolean;
	clone?: (row: T) => void;
	/** More items at the top of a row's menu */
	menuItems?: (row: T) => ReactNode;
}

export const countLabel = <T>(type: ObjectType<T>, count: number) =>
	intl.formatMessage({ id: type.countKey }, { count });

export interface Outcome<T> {
	done: number;
	failed: T[];
	/** The first error, if any row failed */
	error?: unknown;
}

/**
 * Calls `call` for each row, one at a time, because NPMplus reloads nginx after each change.
 * Each run after the first retries only the rows that failed, so a popup can offer to try again.
 */
export function runner<T>(rows: T[], call: (row: T) => Promise<unknown>): () => Promise<Outcome<T>> {
	let pending = rows;
	return async () => {
		const failed: T[] = [];
		let error: unknown;
		for (const row of pending) {
			try {
				await call(row);
			} catch (err) {
				failed.push(row);
				error ??= err;
			}
		}
		const done = pending.length - failed.length;
		pending = failed;
		return { done, failed, error };
	};
}
