import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { useFormikContext } from "formik";
import { useState } from "react";
import { updateAuth } from "src/api/backend";
import { PasswordField } from "src/components/form/PasswordField";
import { FormDialog } from "src/dialogs/FormDialog";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { ADMIN } from "src/modules/Permissions";
import { validateString } from "src/modules/Validations";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** Twelve letters and digits, as the original's generator makes. */
export function randomPassword(length = 12): string {
	const picks = crypto.getRandomValues(new Uint32Array(length));
	return Array.from(picks, (pick) => alphabet[pick % alphabet.length]).join("");
}

const linkClass = "text-xs text-primary underline-offset-4 hover:underline";

function NewPassword() {
	const { setFieldValue } = useFormikContext<{ new: string }>();
	const [shown, setShown] = useState(false);
	return (
		<PasswordField
			name="new"
			label={<T id="user.new-password" />}
			validate={validateString(8, 100)}
			autoComplete="new-password"
			shown={shown}
			actions={
				<span className="flex gap-3">
					<button
						type="button"
						className={linkClass}
						onClick={() => {
							setFieldValue("new", randomPassword());
							setShown(true);
						}}
					>
						<T id="password.generate" />
					</button>
					<button type="button" className={linkClass} onClick={() => setShown(!shown)}>
						<T id={shown ? "password.hide" : "password.show"} />
					</button>
				</span>
			}
		/>
	);
}

const SetPasswordDialog = EasyModal.create(({ userId, remove }: { userId: number } & InnerModalProps) => (
	<FormDialog
		title={<T id="user.set-password" />}
		section={ADMIN}
		main={<NewPassword />}
		initialValues={{ new: "" }}
		onSubmit={async (values) => {
			await updateAuth(userId, values.new);
			showObjectSuccess("user", "saved");
		}}
		remove={remove}
	/>
));

export const showSetPasswordDialog = (userId: number): void => {
	EasyModal.show(SetPasswordDialog, { userId });
};
