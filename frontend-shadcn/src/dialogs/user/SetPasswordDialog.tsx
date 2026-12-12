import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { useField } from "formik";
import { useState } from "react";
import { updateAuth } from "src/api/backend";
import { Field, FieldError, FieldLabel } from "src/components/ui/field";
import { Input } from "src/components/ui/input";
import { FormDialog } from "src/dialogs/FormDialog";
import { showObjectSuccess } from "src/lib/notify";
import { intl, T } from "src/locale";
import { ADMIN } from "src/modules/Permissions";
import { validateString } from "src/modules/Validations";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** Twelve letters and digits, as the original's generator makes. */
export function randomPassword(length = 12): string {
	const picks = crypto.getRandomValues(new Uint32Array(length));
	return Array.from(picks, (pick) => alphabet[pick % alphabet.length]).join("");
}

function PasswordField() {
	const [field, meta, helpers] = useField<string>({ name: "new", validate: validateString(8, 100) });
	const [shown, setShown] = useState(false);
	const invalid = meta.touched && !!meta.error;
	return (
		<Field data-invalid={invalid || undefined}>
			<div className="flex items-baseline justify-between gap-3">
				<FieldLabel htmlFor="new-password">
					<T id="user.new-password" />
				</FieldLabel>
				<span className="flex gap-3 text-xs">
					<button
						type="button"
						className="text-primary underline-offset-4 hover:underline"
						onClick={() => {
							helpers.setValue(randomPassword());
							setShown(true);
						}}
					>
						<T id="password.generate" />
					</button>
					<button
						type="button"
						className="text-primary underline-offset-4 hover:underline"
						onClick={() => setShown(!shown)}
					>
						<T id={shown ? "password.hide" : "password.show"} />
					</button>
				</span>
			</div>
			<Input
				id="new-password"
				type={shown ? "text" : "password"}
				autoComplete="new-password"
				aria-invalid={invalid || undefined}
				placeholder={intl.formatMessage({ id: "user.new-password" })}
				{...field}
			/>
			{invalid && <FieldError>{meta.error}</FieldError>}
		</Field>
	);
}

const SetPasswordDialog = EasyModal.create(({ userId, remove }: { userId: number } & InnerModalProps) => (
	<FormDialog
		title={<T id="user.set-password" />}
		section={ADMIN}
		main={<PasswordField />}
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
