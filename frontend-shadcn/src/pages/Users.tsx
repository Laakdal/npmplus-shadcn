import { IconLock, IconLogin2, IconPlus } from "@tabler/icons-react";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { useMemo } from "react";
import { deleteUser, toggleUser, type User } from "src/api/backend";
import { DataList } from "src/components/data-list/DataList";
import { RowActions } from "src/components/data-list/ObjectActions";
import type { ObjectType } from "src/components/data-list/objectType";
import { EmptyState } from "src/components/EmptyState";
import { HasPermission } from "src/components/HasPermission";
import { Created } from "src/components/host/HostCells";
import { Loading } from "src/components/Loading";
import { PageHeader } from "src/components/layout/PageHeader";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Button } from "src/components/ui/button";
import { DropdownMenuItem } from "src/components/ui/dropdown-menu";
import { useAuthState, useLocaleState } from "src/context";
import { showSetPasswordDialog } from "src/dialogs/user/SetPasswordDialog";
import { showUserDialog } from "src/dialogs/user/UserDialog";
import { useUser, useUsers } from "src/hooks";
import { showError } from "src/lib/notify";
import { formatDateTime, intl, T } from "src/locale";
import { ADMIN, VIEW } from "src/modules/Permissions";

type Row = User & { enabled: boolean };

const rolesLabel = (user: Row) =>
	(user.roles.length ? user.roles : ["standard-user"])
		.map((role) => intl.formatMessage({ id: `role.${role}` }))
		.join(", ");

function Status({ user }: { user: Row }) {
	return (
		<span className="inline-flex items-center gap-2">
			<span
				aria-hidden
				className={user.enabled ? "size-2 rounded-full bg-green-500" : "size-2 rounded-full bg-neutral-500"}
			/>
			<T id={user.enabled ? "enabled" : "disabled"} />
		</span>
	);
}

const column = createColumnHelper<Row>();
const columns: ColumnDef<Row, any>[] = [
	column.accessor("name", { enableHiding: false, meta: { label: "column.name" } }),
	column.accessor("email", { meta: { label: "column.email" } }),
	column.accessor(rolesLabel, { id: "roles", meta: { label: "column.roles" } }),
	column.accessor("enabled", { meta: { label: "column.status" }, cell: ({ row }) => <Status user={row.original} /> }),
	column.accessor("createdOn", {
		meta: { label: "column.created" },
		cell: ({ row }) => <Created host={row.original} />,
	}),
];

/**
 * Users as the shared list sees them. As in the original, your own row can only be edited:
 * it has no Enable, Disable, Delete, Set Password or Sign in as, so you can't lock yourself out.
 */
function useUsersType(meId: number, loginAs: (id: number) => Promise<void>): ObjectType<Row> {
	return useMemo(() => {
		const signInAs = async (user: Row) => {
			try {
				await loginAs(user.id);
			} catch (err) {
				if (err instanceof Error) showError(err.message);
			}
		};
		return {
			object: "user",
			countKey: "users.count",
			queryKeys: ["users", "user"],
			section: ADMIN,
			name: (user) => user.name,
			detail: (user) => user.email,
			toggle: (user, enabled) => toggleUser(user.id, enabled),
			canToggle: (user) => user.id !== meId,
			remove: (user) => deleteUser(user.id),
			canDelete: (user) => user.id !== meId,
			edit: (user) => showUserDialog(user.id),
			menuItems: (user) =>
				user.id !== meId && (
					<>
						<DropdownMenuItem onClick={() => showSetPasswordDialog(user.id)}>
							<IconLock />
							<T id="user.set-password" />
						</DropdownMenuItem>
						<DropdownMenuItem disabled={!user.enabled} onClick={() => signInAs(user)}>
							<IconLogin2 />
							<T id="user.login-as" data={{ name: user.name }} />
						</DropdownMenuItem>
					</>
				),
		};
	}, [meId, loginAs]);
}

function UserCard({ user, type }: { user: Row; type: ObjectType<Row> }) {
	const { locale } = useLocaleState();
	return (
		<div className="space-y-3">
			<div className="space-y-1">
				<p className="font-medium">{user.name}</p>
				<p className="text-xs text-muted-foreground">{user.email}</p>
				<p className="text-xs text-muted-foreground">
					<T id="created-on" data={{ date: formatDateTime(user.createdOn, locale) }} />
				</p>
			</div>
			<div className="flex items-start justify-between gap-3">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
					<span>{rolesLabel(user)}</span>
					<Status user={user} />
				</div>
				<RowActions type={type} row={user} />
			</div>
		</div>
	);
}

function UserList() {
	const { data = [], isLoading, error } = useUsers(["permissions"]);
	const { data: me, isLoading: meLoading, error: meError } = useUser("me");
	const { loginAs } = useAuthState();
	// Until your own account has loaded, rows can't tell it apart, so nothing is shown.
	const type = useUsersType(me?.id ?? 0, loginAs);
	const rows = useMemo(() => data.map((user) => ({ ...user, enabled: !user.isDisabled })), [data]);

	if (isLoading || meLoading || !me) {
		const failed = error ?? meError;
		if (!failed) return <Loading />;
		return (
			<Alert variant="destructive">
				<AlertDescription>
					<T id={failed.message} />
				</AlertDescription>
			</Alert>
		);
	}

	return (
		<DataList
			type={type}
			data={rows}
			columns={columns}
			renderCard={(user) => <UserCard user={user} type={type} />}
			summary={intl.formatMessage(
				{ id: "users.summary" },
				{ count: rows.length, b: (chunks) => <strong>{chunks}</strong> },
			)}
			caption={intl.formatMessage({ id: "users" })}
			columnsKey="npmplus-columns-users"
			searchValues={(user) => [user.name, user.nickname, user.email]}
			actions={
				<Button onClick={() => showUserDialog("new")}>
					<IconPlus data-icon="inline-start" />
					<T id="object.add" tData={{ object: "user" }} />
				</Button>
			}
			empty={<EmptyState object="user" objects="users" section={ADMIN} onAdd={() => showUserDialog("new")} />}
		/>
	);
}

export default function Users() {
	return (
		<>
			<PageHeader title={<T id="users" />} description={<T id="users.description" />} />
			<HasPermission section={ADMIN} permission={VIEW}>
				<UserList />
			</HasPermission>
		</>
	);
}
