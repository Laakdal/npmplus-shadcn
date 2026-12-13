import { IconCopy, IconDots, IconPower, IconTrash } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { countLabel, type ListRow, type ObjectType, type Outcome, runner } from "src/components/data-list/objectType";
import { Button } from "src/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "src/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "src/components/ui/tooltip";
import { showConfirmDialog } from "src/dialogs/ConfirmDialog";
import { useUser } from "src/hooks";
import { errorText, showError, showObjectSuccess, showObjectsSuccess } from "src/lib/notify";
import { intl, T } from "src/locale";
import { hasPermission, MANAGE } from "src/modules/Permissions";

type Action = "enabled" | "disabled" | "deleted";

/**
 * Enable, disable and delete, for one row from its menu or for the ticked rows.
 * With `ticked`, messages count the rows ("2 Proxy Hosts have been deleted") and rows that failed stay ticked.
 */
function useObjectActions<R extends ListRow>(type: ObjectType<R>, ticked?: { keep: (rows: R[]) => void }) {
	const queryClient = useQueryClient();

	const finish = (action: Action, { done, failed }: Outcome<R>) => {
		if (done > 0) {
			if (ticked) showObjectsSuccess(type.countKey, done, action);
			else showObjectSuccess(type.object, action);
		}
		ticked?.keep(failed);
		for (const key of type.queryKeys) queryClient.invalidateQueries({ queryKey: [key] });
	};

	const toggle = async (rows: R[], enabled: boolean) => {
		const set = type.toggle;
		if (!set) return;
		const outcome = await runner(rows, (row) => set(row, enabled))();
		finish(enabled ? "enabled" : "disabled", outcome);
		if (outcome.error) showError(intl.formatMessage({ id: errorText(outcome.error) }));
	};

	const confirmDelete = (rows: R[]) => {
		if (!type.remove) return;
		const run = runner(rows, type.remove);
		const [row] = rows;
		showConfirmDialog({
			title: ticked ? (
				<T id="object.delete" data={{ object: countLabel(type, rows.length) }} />
			) : (
				<T id="object.delete" tData={{ object: type.object }} />
			),
			children: ticked ? (
				<>
					<T id="object.delete-many.content" data={{ objects: countLabel(type, rows.length) }} />
					<ul className="mt-2 font-medium text-foreground">
						{rows.map((row) => (
							<li key={row.id}>{type.name(row)}</li>
						))}
					</ul>
				</>
			) : (
				<>
					<T id="object.delete.content" tData={{ object: type.object }} />
					<p className="mt-2 font-medium text-foreground">{type.name(row)}</p>
					{type.detail && <p>{type.detail(row)}</p>}
				</>
			),
			confirmLabel: <T id="action.delete" />,
			onConfirm: async () => {
				const outcome = await run();
				finish("deleted", outcome);
				if (outcome.error) throw outcome.error;
			},
		});
	};

	return { toggle, confirmDelete };
}

export function RowActions<R extends ListRow>({ type, row }: { type: ObjectType<R>; row: R }) {
	const { toggle, confirmDelete } = useObjectActions(type);
	const { data: me } = useUser("me");
	const canManage = hasPermission(type.section, MANAGE, me?.permissions, me?.roles);
	const canEdit = type.edit && (type.canEdit?.(row) ?? true);
	const canDelete = canManage && Boolean(type.remove) && (type.canDelete?.(row) ?? true);
	const canToggle = canManage && type.toggle && (type.canToggle?.(row) ?? true);
	const canClone = canManage && type.clone;
	const viewItems = type.viewItems?.(row);
	const extra = canManage && type.menuItems?.(row);
	const hasMenu = viewItems || extra || canClone || canToggle || canDelete;
	const someRowsHaveMenu =
		type.viewItems || (canManage && (type.menuItems || type.clone || type.toggle || type.remove));
	const lockedReason = hasMenu || !canManage ? undefined : type.lockedReason?.(row);
	return (
		<div className="flex items-center justify-end gap-1">
			{canEdit && (
				<Button variant="ghost" onClick={() => type.edit?.(row)}>
					<T id="action.edit" />
				</Button>
			)}
			{!hasMenu && someRowsHaveMenu && !lockedReason && <span aria-hidden className="size-7 shrink-0" />}
			{lockedReason && (
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								variant="ghost"
								size="icon-sm"
								aria-disabled
								aria-label={intl.formatMessage({ id: "action.more" })}
								className="cursor-default opacity-40 hover:bg-transparent aria-expanded:bg-transparent"
							/>
						}
					>
						<IconDots />
					</TooltipTrigger>
					<TooltipContent className="max-w-64">{lockedReason}</TooltipContent>
				</Tooltip>
			)}
			{hasMenu && (
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label={intl.formatMessage({ id: "action.more" })}
							/>
						}
					>
						<IconDots />
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end" className="w-40">
						{viewItems}
						{extra}
						{canClone && (
							<DropdownMenuItem onClick={() => type.clone?.(row)}>
								<IconCopy />
								<T id="action.clone" />
							</DropdownMenuItem>
						)}
						{canToggle && (
							<DropdownMenuItem onClick={() => toggle([row], !row.enabled)}>
								<IconPower />
								<T id={row.enabled ? "action.disable" : "action.enable"} />
							</DropdownMenuItem>
						)}
						{canDelete && (
							<>
								{(viewItems || extra || canClone || canToggle) && <DropdownMenuSeparator />}
								<DropdownMenuItem variant="destructive" onClick={() => confirmDelete([row])}>
									<IconTrash />
									<T id="action.delete" />
								</DropdownMenuItem>
							</>
						)}
					</DropdownMenuContent>
				</DropdownMenu>
			)}
		</div>
	);
}

export function BulkActions<R extends ListRow>({
	type,
	rows,
	keep,
}: {
	type: ObjectType<R>;
	rows: R[];
	keep: (rows: R[]) => void;
}) {
	const { toggle, confirmDelete } = useObjectActions(type, { keep });
	const [busy, setBusy] = useState(false);
	const toggleable = type.toggle ? rows.filter((row) => type.canToggle?.(row) ?? true) : [];
	const toEnable = toggleable.filter((row) => !row.enabled);
	const toDisable = toggleable.filter((row) => row.enabled);
	const toDelete = type.remove ? rows.filter((row) => type.canDelete?.(row) ?? true) : [];

	const toggleAll = async (targets: R[], enabled: boolean) => {
		setBusy(true);
		await toggle(targets, enabled);
		setBusy(false);
	};

	return (
		<>
			{toEnable.length > 0 && (
				<Button variant="outline" disabled={busy} onClick={() => toggleAll(toEnable, true)}>
					<IconPower data-icon="inline-start" />
					<T id="action.enable-count" data={{ count: toEnable.length }} />
				</Button>
			)}
			{toDisable.length > 0 && (
				<Button variant="outline" disabled={busy} onClick={() => toggleAll(toDisable, false)}>
					<IconPower data-icon="inline-start" />
					<T id="action.disable-count" data={{ count: toDisable.length }} />
				</Button>
			)}
			{toDelete.length > 0 && (
				<Button variant="destructive" disabled={busy} onClick={() => confirmDelete(toDelete)}>
					<IconTrash data-icon="inline-start" />
					<T id="action.delete-count" data={{ count: toDelete.length }} />
				</Button>
			)}
		</>
	);
}
