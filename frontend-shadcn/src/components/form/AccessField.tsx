import { IconArrowDown, IconArrowUp, IconLock, IconLockOpen2, IconPlus, IconWorld, IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";
import type { AccessList, ProxyLocation } from "src/api/backend";
import { Button } from "src/components/ui/button";
import { Field, FieldError } from "src/components/ui/field";
import { useLocaleState } from "src/context";
import { useAccessLists } from "src/hooks";
import { formatDateTime, intl, T } from "src/locale";
import { OptionSelect } from "./OptionSelect";
import { SelectField } from "./SelectField";
import { useControl } from "./useControl";

type AccessType = ProxyLocation["npmplusAccessListType"];

const icons: Record<AccessType, ReactNode> = {
	global: <IconWorld />,
	public: <IconLockOpen2 />,
	custom: <IconLock />,
};

const typeOption = (type: AccessType) => ({
	value: type,
	label: intl.formatMessage({ id: `access-list.${type}` }),
	description: intl.formatMessage({ id: `access-list.${type}.subtitle` }),
	icon: icons[type],
});

interface Props {
	/** Field with the access list IDs. Their order is the order nginx checks them in. */
	name: string;
	typeName: string;
	label: ReactNode;
	/** Custom locations can also follow their host. */
	allowGlobal?: boolean;
}
export function AccessField({ name, typeName, label, allowGlobal = false }: Props) {
	const { locale } = useLocaleState();
	const { data: lists = [], error } = useAccessLists(["owner", "items", "clients"]);
	const { value: savedIds, setValue: setIds } = useControl<number[]>(name);
	const { value: type } = useControl<AccessType>(typeName);
	const ids = savedIds ?? [];

	const types: AccessType[] = ["public"];
	if (allowGlobal) types.unshift("global");
	if (lists.length > 0 || type === "custom") types.push("custom");

	const listOption = (list: AccessList) => ({
		value: list.id as number,
		label: list.name,
		description: intl.formatMessage(
			{ id: "access-list.subtitle" },
			{
				users: list.items?.length,
				rules: list.clients?.length,
				date: list.createdOn ? formatDateTime(list.createdOn, locale) : "N/A",
			},
		),
	});
	const unused = lists.filter(({ id }) => !ids.includes(id as number));

	const swap = (index: number, other: number) => {
		const next = [...ids];
		[next[index], next[other]] = [next[other], next[index]];
		setIds(next);
	};

	return (
		<div className="space-y-2">
			<SelectField name={typeName} label={label} options={types.map(typeOption)} />
			{error && (
				<Field data-invalid>
					<FieldError>
						<T id={error.message} />
					</FieldError>
				</Field>
			)}
			{type === "custom" && (
				<>
					{ids.map((id, index) => {
						const name = `${intl.formatMessage({ id: "access-list" })} ${index + 1}`;
						return (
							<div key={id} className="flex items-center gap-1">
								<OptionSelect
									aria-label={name}
									options={lists
										.filter((list) => list.id === id || unused.includes(list))
										.map(listOption)}
									value={id}
									onValueChange={(next) =>
										setIds(ids.map((current, i) => (i === index ? next : current)))
									}
									className="min-w-0 flex-1"
								/>
								{index > 0 && (
									<Button
										variant="ghost"
										size="icon"
										aria-label={intl.formatMessage({ id: "action.move-up" })}
										onClick={() => swap(index, index - 1)}
									>
										<IconArrowUp />
									</Button>
								)}
								{index < ids.length - 1 && (
									<Button
										variant="ghost"
										size="icon"
										aria-label={intl.formatMessage({ id: "action.move-down" })}
										onClick={() => swap(index, index + 1)}
									>
										<IconArrowDown />
									</Button>
								)}
								<Button
									variant="ghost"
									size="icon"
									aria-label={intl.formatMessage({ id: "action.remove-item" }, { item: name })}
									onClick={() => setIds(ids.filter((current) => current !== id))}
								>
									<IconX />
								</Button>
							</div>
						);
					})}
					{unused.length > 0 && (
						<Button variant="outline" size="sm" onClick={() => setIds([...ids, unused[0].id as number])}>
							<IconPlus data-icon="inline-start" />
							<T id="action.add" />
						</Button>
					)}
				</>
			)}
		</div>
	);
}
