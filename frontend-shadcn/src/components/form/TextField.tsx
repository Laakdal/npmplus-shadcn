import type { FieldValidator } from "formik";
import type { ComponentProps, ReactNode } from "react";
import { Field, FieldError, FieldLabel } from "src/components/ui/field";
import { Input } from "src/components/ui/input";
import { useControl } from "./useControl";

interface Props extends Pick<ComponentProps<"input">, "placeholder" | "inputMode" | "className"> {
	name: string;
	label: ReactNode;
	validate?: FieldValidator;
	onValueChange?: (value: string) => void;
}
export function TextField({ name, label, validate, onValueChange, className, ...props }: Props) {
	const { id, value, error, errorId, setValue, setTouched, aria } = useControl<string>(name, validate);
	return (
		<Field className={className} data-invalid={Boolean(error)}>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<Input
				id={id}
				autoComplete="off"
				value={value ?? ""}
				onChange={(event) => (onValueChange ?? setValue)(event.target.value)}
				onBlur={setTouched}
				{...aria}
				{...props}
			/>
			{error && <FieldError id={errorId}>{error}</FieldError>}
		</Field>
	);
}
