import { useQueryClient } from "@tanstack/react-query";
import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { setPermissions } from "src/api/backend";
import { SwitchField } from "src/components/form/SwitchField";
import { TextField } from "src/components/form/TextField";
import { type FormCardDef, FormDialog } from "src/dialogs/FormDialog";
import { useSetUser, useUser } from "src/hooks";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { ADMIN } from "src/modules/Permissions";
import { validateEmail, validateString } from "src/modules/Validations";
import { PermissionsFields } from "./PermissionsFields";
import { permissionChanges, samePermissions, toFormValues, toUserPayload, type UserValues } from "./values";

const optionsCard: FormCardDef<UserValues> = {
	id: "options",
	title: <T id="section.options" />,
	summary: <T id="section.user-options.summary" />,
	fields: [],
	changes: ({ isAdmin, isDisabled }) => Number(isAdmin) + Number(isDisabled),
	content: (
		<div className="divide-y divide-divider">
			<SwitchField name="isAdmin" label={<T id="role.admin" />} />
			<SwitchField name="isDisabled" label={<T id="disabled" />} />
		</div>
	),
};

const permissionsCard: FormCardDef<UserValues> = {
	id: "permissions",
	title: <T id="action.permissions" />,
	summary: <T id="section.permissions.summary" />,
	fields: [],
	changes: ({ permissions, isAdmin }) => permissionChanges(permissions, isAdmin),
	content: <PermissionsFields />,
};

const main = (
	<div className="space-y-4">
		<div className="grid gap-4 sm:grid-cols-2">
			<TextField name="name" label={<T id="user.full-name" />} validate={validateString(1, 50)} />
			<TextField name="nickname" label={<T id="user.nickname" />} validate={validateString(1, 30)} />
		</div>
		<TextField name="email" label={<T id="email-address" />} inputMode="email" validate={validateEmail()} />
	</div>
);

const UserDialog = EasyModal.create(({ userId, remove }: { userId: number | "new" } & InnerModalProps) => {
	const queryClient = useQueryClient();
	const { data, error } = useUser(userId, { gcTime: 0 });
	const { data: me, error: meError } = useUser("me");
	const { mutateAsync: setUser } = useSetUser();
	const savedId = userId === "new" ? undefined : userId;
	// The original hides roles, the disabled switch and permissions from your own account, so you can't lock yourself out.
	const self = savedId !== undefined && savedId === me?.id;
	const cards = self ? [] : savedId ? [optionsCard, permissionsCard] : [optionsCard];
	const initialValues = data && me ? toFormValues(data) : undefined;

	const save = async (values: UserValues) => {
		await setUser(toUserPayload(values, savedId, self));
		if (savedId && !self && initialValues && !samePermissions(values.permissions, initialValues.permissions)) {
			await setPermissions(savedId, values.permissions);
			await queryClient.invalidateQueries({ queryKey: ["users"] });
			await queryClient.invalidateQueries({ queryKey: ["user"] });
		}
		showObjectSuccess("user", "saved");
	};

	return (
		<FormDialog
			title={<T id={savedId ? "object.edit" : "object.add"} tData={{ object: "user" }} />}
			section={self ? undefined : ADMIN}
			main={main}
			cards={cards}
			initialValues={initialValues}
			loadError={error ?? meError}
			onSubmit={save}
			remove={remove}
		/>
	);
});

export const showUserDialog = (userId: number | "new"): void => {
	EasyModal.show(UserDialog, { userId });
};
