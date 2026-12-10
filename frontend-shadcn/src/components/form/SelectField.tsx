import type { ReactNode } from "react";
import { Field, FieldLabel } from "src/components/ui/field";
import { OptionSelect, type SelectOption } from "./OptionSelect";
import { useControl } from "./useControl";

interface Props {
	name: string;
	label: ReactNode;
	options: SelectOption<string>[];
	/** Puts the label beside the control, to line up with the switches. */
	inline?: boolean;
	className?: string;
	onValueChange?: (value: string) => void;
}
export function SelectField({ name, label, options, inline, className, onValueChange }: Props) {
	const { id, value, setValue } = useControl<string>(name);
	return (
		<Field orientation={inline ? "horizontal" : "vertical"} className={className}>
			<FieldLabel htmlFor={id} className={inline ? "font-normal" : undefined}>
				{label}
			</FieldLabel>
			<OptionSelect
				id={id}
				options={options}
				value={value ?? options[0].value}
				onValueChange={onValueChange ?? setValue}
				className={inline ? "w-52 shrink-0" : undefined}
			/>
		</Field>
	);
}
