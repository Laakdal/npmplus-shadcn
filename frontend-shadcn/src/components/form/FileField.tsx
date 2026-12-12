import type { ReactNode } from "react";
import { Field, FieldError, FieldLabel } from "src/components/ui/field";
import { Input } from "src/components/ui/input";
import { intl } from "src/locale";
import { useControl } from "./useControl";

const requireFile = (file: File | null) => (file ? undefined : intl.formatMessage({ id: "error.required" }));

export function FileField({ name, label, required = false }: { name: string; label: ReactNode; required?: boolean }) {
	const { id, error, errorId, setValue, setTouched, aria } = useControl<File | null>(
		name,
		required ? requireFile : undefined,
	);
	return (
		<Field data-invalid={Boolean(error)}>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<Input
				id={id}
				type="file"
				className="py-1.5 file:mr-3 file:text-foreground"
				onChange={(event) => setValue(event.currentTarget.files?.[0] ?? null)}
				onBlur={() => setTouched()}
				{...aria}
			/>
			{error && <FieldError id={errorId}>{error}</FieldError>}
		</Field>
	);
}
