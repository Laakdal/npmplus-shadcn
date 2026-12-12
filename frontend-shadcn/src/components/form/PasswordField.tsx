import { type FieldValidator, useField } from "formik";
import { type ReactNode, useId } from "react";
import { Field, FieldError, FieldLabel } from "src/components/ui/field";
import { Input } from "src/components/ui/input";

interface Props {
	name: string;
	label: ReactNode;
	validate?: FieldValidator;
	autoComplete: "current-password" | "new-password";
	/** Shows the password as plain text */
	shown?: boolean;
	/** Links beside the label, such as Generate */
	actions?: ReactNode;
}
export function PasswordField({ name, label, validate, autoComplete, shown, actions }: Props) {
	const id = useId();
	const [field, meta] = useField<string>({ name, validate });
	const invalid = meta.touched && !!meta.error;
	return (
		<Field data-invalid={invalid || undefined}>
			<div className="flex items-baseline justify-between gap-3">
				<FieldLabel htmlFor={id}>{label}</FieldLabel>
				{actions}
			</div>
			<Input
				id={id}
				type={shown ? "text" : "password"}
				autoComplete={autoComplete}
				aria-invalid={invalid || undefined}
				aria-describedby={invalid ? `${id}-error` : undefined}
				{...field}
			/>
			{invalid && <FieldError id={`${id}-error`}>{meta.error}</FieldError>}
		</Field>
	);
}
