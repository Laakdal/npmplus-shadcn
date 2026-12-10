import { cn } from "cn";
import type { ReactNode } from "react";
import { buttonVariants } from "src/components/ui/button";
import {
	Combobox,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
	ComboboxTrigger,
	ComboboxValue,
} from "src/components/ui/combobox";
import { Field, FieldLabel } from "src/components/ui/field";
import { intl, T } from "src/locale";
import type { SelectOption } from "./OptionSelect";
import { useControl } from "./useControl";

interface Props<Value> {
	name: string;
	label: ReactNode;
	options: SelectOption<Value>[];
	placeholder?: string;
	disabled?: boolean;
	onValueChange?: (value: Value) => void;
}
/** A select with a search box, for lists that can get long. */
export function SearchSelect<Value extends string | number>({
	name,
	label,
	options,
	placeholder,
	disabled,
	onValueChange,
}: Props<Value>) {
	const { id, value, setValue } = useControl<Value>(name);
	const search = intl.formatMessage({ id: "search" });
	return (
		<Field data-disabled={disabled}>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<Combobox
				items={options}
				value={options.find((option) => option.value === value) ?? null}
				onValueChange={(option) => option && (onValueChange ?? setValue)(option.value)}
				disabled={disabled}
			>
				<ComboboxTrigger
					id={id}
					className={cn(
						buttonVariants({ variant: "outline" }),
						"w-full justify-between bg-transparent px-2.5 font-normal dark:bg-input/30",
					)}
				>
					<span className="truncate">
						<ComboboxValue placeholder={placeholder} />
					</span>
				</ComboboxTrigger>
				<ComboboxContent className="min-w-(--anchor-width)">
					<ComboboxInput showTrigger={false} aria-label={search} placeholder={search} />
					<ComboboxEmpty>
						<T id="no-results" />
					</ComboboxEmpty>
					<ComboboxList>
						{(option: SelectOption<Value>) => (
							<ComboboxItem key={option.value} value={option}>
								<span className="flex min-w-0 flex-col">
									<span className="break-words">{option.label}</span>
									{option.description && (
										<span className="text-xs text-muted-foreground">{option.description}</span>
									)}
								</span>
							</ComboboxItem>
						)}
					</ComboboxList>
				</ComboboxContent>
			</Combobox>
		</Field>
	);
}
