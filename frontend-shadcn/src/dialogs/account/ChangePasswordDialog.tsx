import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { updateAuth } from "src/api/backend";
import { PasswordField } from "src/components/form/PasswordField";
import { FormDialog } from "src/dialogs/FormDialog";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { validateString } from "src/modules/Validations";

interface Values {
	current: string;
	new: string;
	confirm: string;
}

const ChangePasswordDialog = EasyModal.create(({ remove }: InnerModalProps) => (
	<FormDialog<Values>
		title={<T id="user.change-password" />}
		main={
			<>
				<PasswordField
					name="current"
					label={<T id="user.current-password" />}
					validate={validateString(1, 255)}
					autoComplete="current-password"
				/>
				<PasswordField
					name="new"
					label={<T id="user.new-password" />}
					validate={validateString(8, 100)}
					autoComplete="new-password"
				/>
				<PasswordField
					name="confirm"
					label={<T id="user.confirm-password" />}
					validate={validateString(8, 100)}
					autoComplete="new-password"
				/>
			</>
		}
		initialValues={{ current: "", new: "", confirm: "" }}
		onSubmit={async (values) => {
			if (values.new !== values.confirm) throw new Error("error.passwords-must-match");
			await updateAuth("me", values.new, values.current);
			showObjectSuccess("user", "saved");
		}}
		remove={remove}
	/>
));

export const showChangePasswordDialog = (): void => {
	EasyModal.show(ChangePasswordDialog);
};
