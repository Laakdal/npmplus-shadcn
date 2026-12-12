import type { ReactNode } from "react";
import { Field, FieldLabel } from "src/components/ui/field";
import { Switch } from "src/components/ui/switch";
import { useControl } from "./useControl";

interface Props {
	name: string;
	label: ReactNode;
	disabled?: boolean;
	/** Shown when nothing is saved yet. */
	defaultValue?: boolean;
	onValueChange?: (value: boolean) => void;
}
export function SwitchField({ name, label, disabled, defaultValue = false, onValueChange }: Props) {
	const { id, value, setValue } = useControl<boolean>(name);
	return (
		<Field orientation="horizontal" data-disabled={disabled} className="py-4">
			<FieldLabel htmlFor={id} className="leading-5.25 font-normal">
				{label}
			</FieldLabel>
			<Switch
				id={id}
				checked={value ?? defaultValue}
				disabled={disabled}
				onCheckedChange={(checked) => (onValueChange ?? setValue)(checked)}
			/>
		</Field>
	);
}
