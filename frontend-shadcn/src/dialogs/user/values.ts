import type { User, UserPermissions } from "src/api/backend";
import {
	ACCESS_LISTS,
	ALL,
	CERTIFICATES,
	DEAD_HOSTS,
	HIDDEN,
	MANAGE,
	PROXY_HOSTS,
	REDIRECTION_HOSTS,
	STREAMS,
	USER,
	VIEW,
} from "src/modules/Permissions";

export type Level = typeof MANAGE | typeof VIEW | typeof HIDDEN;

/** The sections a user can be given, in the order the original lists them. */
export const sections = [PROXY_HOSTS, REDIRECTION_HOSTS, DEAD_HOSTS, STREAMS, ACCESS_LISTS, CERTIFICATES] as const;
export type PermissionSection = (typeof sections)[number];

export type PermissionValues = { visibility: typeof USER | typeof ALL } & Record<PermissionSection, Level>;

export interface UserValues {
	name: string;
	nickname: string;
	email: string;
	isAdmin: boolean;
	isDisabled: boolean;
	permissions: PermissionValues;
}

const hostSections: PermissionSection[] = [PROXY_HOSTS, REDIRECTION_HOSTS, DEAD_HOSTS, STREAMS];

const toPermissions = (permissions: UserPermissions | undefined, isAdmin: boolean): PermissionValues => ({
	visibility: (permissions?.visibility as PermissionValues["visibility"]) ?? (isAdmin ? ALL : USER),
	...(Object.fromEntries(sections.map((section) => [section, (permissions?.[section] as Level) ?? MANAGE])) as Record<
		PermissionSection,
		Level
	>),
});

export function toFormValues(user: User): UserValues {
	const isAdmin = user.roles.includes("admin");
	return {
		name: user.name,
		nickname: user.nickname,
		email: user.email,
		isAdmin,
		isDisabled: user.isDisabled,
		permissions: toPermissions(user.permissions, isAdmin),
	};
}

/**
 * The user as the original sends it. Your own roles and disabled flag are left out,
 * so that you can't lock yourself out.
 */
export function toUserPayload(
	{ permissions: _, isAdmin, ...values }: UserValues,
	id: number | undefined,
	self: boolean,
) {
	const payload: Partial<User> = { id, roles: [], ...values };
	if (self) {
		delete payload.isDisabled;
		delete payload.roles;
	} else if (isAdmin) {
		payload.roles = ["admin"];
	}
	return payload as User;
}

/** Sets a level, and lets the user see what that section needs: access lists for proxy hosts, certificates for hosts and streams. */
export function setLevel(permissions: PermissionValues, section: PermissionSection, level: Level): PermissionValues {
	const next = { ...permissions, [section]: level };
	if (level !== HIDDEN) {
		if (section === PROXY_HOSTS && next.accessLists === HIDDEN) next.accessLists = VIEW;
		if (hostSections.includes(section) && next.certificates === HIDDEN) next.certificates = VIEW;
	}
	return next;
}

/** Whether Hidden is off for a section, because a section the user can see needs it. */
export function hiddenLocked(permissions: PermissionValues, section: PermissionSection): boolean {
	if (section === ACCESS_LISTS) return permissions.proxyHosts !== HIDDEN;
	if (section === CERTIFICATES) return hostSections.some((host) => permissions[host] !== HIDDEN);
	return false;
}

/** How many permissions differ from what NPMplus gives a new user. */
export const permissionChanges = (permissions: PermissionValues, isAdmin: boolean) =>
	Number(permissions.visibility !== (isAdmin ? ALL : USER)) +
	(isAdmin ? 0 : sections.filter((section) => permissions[section] !== MANAGE).length);

export const samePermissions = (a: PermissionValues, b: PermissionValues) =>
	a.visibility === b.visibility && sections.every((section) => a[section] === b[section]);
