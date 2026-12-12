import { cn } from "cn";
import type { ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "src/components/ui/select";

export interface SelectOption<Value> {
	value: Value;
	label: string;
	description?: string;
	icon?: ReactNode;
}

interface Props<Value> {
	id?: string;
	options: SelectOption<Value>[];
	value: Value;
	onValueChange: (value: Value) => void;
	className?: string;
	"aria-label"?: string;
}
export function OptionSelect<Value extends string | number>({
	id,
	options,
	value,
	onValueChange,
	className,
	"aria-label": ariaLabel,
}: Props<Value>) {
	return (
		<Select items={options} value={value} onValueChange={(next) => next !== null && onValueChange(next as Value)}>
			<SelectTrigger
				id={id}
				aria-label={ariaLabel}
				className={cn("w-full data-placeholder:text-foreground", className)}
			>
				<SelectValue />
			</SelectTrigger>
			<SelectContent alignItemWithTrigger={false} align="start">
				{options.map((option) => (
					<SelectItem key={option.value} value={option.value}>
						{option.icon}
						{option.description ? (
							<span className="flex min-w-0 flex-1 items-center justify-between gap-3">
								<span className="max-w-full shrink-0 truncate">{option.label}</span>
								<span className="min-w-0 truncate text-muted-foreground">{option.description}</span>
							</span>
						) : (
							option.label
						)}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
