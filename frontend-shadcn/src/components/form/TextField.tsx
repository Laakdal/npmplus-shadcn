import type { FieldValidator } from "formik";
import type { ComponentProps, ReactNode } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "src/components/ui/field";
import { Input } from "src/components/ui/input";
import { useControl } from "./useControl";

interface Props extends Pick<ComponentProps<"input">, "placeholder" | "inputMode" | "className" | "disabled"> {
	name: string;
	label: ReactNode;
	description?: ReactNode;
	suggestions?: string[];
	validate?: FieldValidator;
	onValueChange?: (value: string) => void;
}
export function TextField({
	name,
	label,
	description,
	suggestions,
	validate,
	onValueChange,
	className,
	...props
}: Props) {
	const { id, value, error, errorId, setValue, setTouched, aria } = useControl<string>(name, validate);
	return (
		<Field className={className} data-invalid={Boolean(error)}>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<Input
				id={id}
				autoComplete="off"
				list={suggestions && `${id}-suggestions`}
				value={value ?? ""}
				onChange={(event) => (onValueChange ?? setValue)(event.target.value)}
				onBlur={() => setTouched()}
				{...aria}
				{...props}
			/>
			{suggestions && (
				<datalist id={`${id}-suggestions`}>
					{suggestions.map((suggestion) => (
						<option key={suggestion} value={suggestion} />
					))}
				</datalist>
			)}
			{description && <FieldDescription>{description}</FieldDescription>}
			{error && <FieldError id={errorId}>{error}</FieldError>}
		</Field>
	);
}
