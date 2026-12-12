import { Autocomplete } from "@base-ui/react/autocomplete";
import { IconSelector } from "@tabler/icons-react";
import type { FieldValidator } from "formik";
import { type ComponentProps, type ReactNode, useState } from "react";
import { ComboboxContent, ComboboxList } from "src/components/ui/combobox";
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
	const [open, setOpen] = useState(false);
	const query = String(value ?? "")
		.trim()
		.toLowerCase();
	const matches = suggestions?.filter((suggestion) => suggestion.toLowerCase().includes(query)) ?? [];
	return (
		<Field className={className} data-invalid={Boolean(error)}>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			{suggestions ? (
				<Autocomplete.Root
					items={suggestions}
					filteredItems={matches}
					open={open && matches.length > 0}
					onOpenChange={setOpen}
					value={value ?? ""}
					onValueChange={(next) => (onValueChange ?? setValue)(next)}
					openOnInputClick
				>
					<div className="relative">
						<Autocomplete.Input
							render={<Input id={id} onBlur={() => setTouched()} {...aria} {...props} className="pr-8" />}
						/>
						<Autocomplete.Trigger
							tabIndex={-1}
							aria-hidden
							className="absolute inset-y-0 right-0 flex w-8 cursor-default items-center justify-center text-muted-foreground"
						>
							<IconSelector className="size-4" />
						</Autocomplete.Trigger>
					</div>
					<ComboboxContent className="min-w-(--anchor-width) data-empty:hidden">
						<ComboboxList>
							{(suggestion: string) => (
								<Autocomplete.Item
									key={suggestion}
									value={suggestion}
									className="flex w-full cursor-default items-center rounded-sm py-1.5 pl-2 text-sm leading-5.25 outline-hidden select-none data-highlighted:bg-menu-highlight"
								>
									{suggestion}
								</Autocomplete.Item>
							)}
						</ComboboxList>
					</ComboboxContent>
				</Autocomplete.Root>
			) : (
				<Input
					id={id}
					autoComplete="off"
					value={value ?? ""}
					onChange={(event) => (onValueChange ?? setValue)(event.target.value)}
					onBlur={() => setTouched()}
					{...aria}
					{...props}
				/>
			)}
			{description && <FieldDescription>{description}</FieldDescription>}
			{error && <FieldError id={errorId}>{error}</FieldError>}
		</Field>
	);
}
