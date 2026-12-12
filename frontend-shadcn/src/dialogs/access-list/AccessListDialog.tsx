import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { SwitchField } from "src/components/form/SwitchField";
import { TextField } from "src/components/form/TextField";
import { customized, type FormCardDef, FormDialog } from "src/dialogs/FormDialog";
import { useAccessList, useSetAccessList } from "src/hooks";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { ACCESS_LISTS } from "src/modules/Permissions";
import { validateString } from "src/modules/Validations";
import { RulesFields } from "./RulesFields";
import { UsersFields } from "./UsersFields";
import { type AccessListValues, toFormValues, toPayload, validate } from "./values";

const cards: FormCardDef<AccessListValues>[] = [
	{
		id: "users",
		title: <T id="column.authorizations" />,
		summary: <T id="section.users.summary" />,
		fields: ["items"],
		badge: ({ items }) => items.length > 0 && <T id="access-list.auth-count" data={{ count: items.length }} />,
		content: <UsersFields />,
	},
	{
		id: "rules",
		title: <T id="column.rules" />,
		summary: <T id="section.rules.summary" />,
		fields: ["clients"],
		badge: ({ clients }) =>
			clients.length > 0 && <T id="access-list.access-count" data={{ count: clients.length }} />,
		content: <RulesFields />,
	},
	{
		id: "options",
		title: <T id="section.options" />,
		summary: <T id="section.access-options.summary" />,
		fields: [],
		badge: ({ satisfyAny, passAuth }) => customized(Number(satisfyAny) + Number(passAuth)),
		content: (
			<div className="divide-y">
				<SwitchField name="satisfyAny" label={<T id="access-list.satisfy-any" />} />
				<SwitchField name="passAuth" label={<T id="access-list.pass-auth" />} />
			</div>
		),
	},
];

const AccessListDialog = EasyModal.create(({ listId, remove }: { listId: number | "new" } & InnerModalProps) => {
	const { data, error } = useAccessList(listId, ["items", "clients"], { gcTime: 0 });
	const { mutateAsync: setAccessList } = useSetAccessList();
	const savedId = listId === "new" ? undefined : listId;

	const save = async (values: AccessListValues) => {
		const refused = validate(values);
		if (refused) throw new Error(refused);
		await setAccessList(toPayload(values, savedId));
		showObjectSuccess("access-list", "saved");
	};

	return (
		<FormDialog
			title={<T id={savedId ? "object.edit" : "object.add"} tData={{ object: "access-list" }} />}
			section={ACCESS_LISTS}
			main={<TextField name="name" label={<T id="column.name" />} validate={validateString(1, 255)} />}
			cards={cards}
			initialValues={data && toFormValues(data)}
			loadError={error}
			onSubmit={save}
			remove={remove}
		/>
	);
});

export const showAccessListDialog = (listId: number | "new"): void => {
	EasyModal.show(AccessListDialog, { listId });
};
