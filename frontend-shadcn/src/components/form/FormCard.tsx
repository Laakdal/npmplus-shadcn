import { IconChevronDown } from "@tabler/icons-react";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "src/components/ui/collapsible";
import { T } from "src/locale";

interface Props {
	title: ReactNode;
	summary: ReactNode;
	/** Shown in place of "Using defaults" when anything differs from a new item. */
	badge?: ReactNode;
	hasError?: boolean;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	children: ReactNode;
}

export function FormCards({ children }: { children: ReactNode }) {
	return <div className="divide-y divide-divider overflow-hidden rounded-lg border border-divider">{children}</div>;
}

export function FormCard({ title, summary, badge, hasError, open, onOpenChange, children }: Props) {
	return (
		<Collapsible open={open} onOpenChange={onOpenChange}>
			<CollapsibleTrigger className="group flex h-11.5 w-full cursor-pointer items-center gap-3 bg-background py-3 pr-3 pl-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset dark:bg-card">
				<span className="flex min-w-22 shrink-0 items-center gap-1.5 text-sm/[21px] font-medium whitespace-nowrap">
					{title}
					{hasError && (
						<span className="size-1.5 shrink-0 rounded-full bg-destructive">
							<span className="sr-only">
								<T id="tab-has-errors" />
							</span>
						</span>
					)}
				</span>
				<span className="hidden min-w-0 flex-1 truncate text-[13px]/[19.5px] text-muted-foreground sm:block">
					{summary}
				</span>
				<span
					className={cn(
						"ml-auto shrink-0 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
						badge ? "bg-primary/20 text-primary" : "border border-divider",
					)}
				>
					{badge || <T id="section.using-defaults" />}
				</span>
				<IconChevronDown className="size-4 shrink-0 transition-[rotate] duration-200 ease-out group-data-panel-open:rotate-180 motion-reduce:transition-none" />
			</CollapsibleTrigger>
			<CollapsibleContent
				keepMounted
				className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-300 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none"
			>
				<div className="space-y-4 p-4">{children}</div>
			</CollapsibleContent>
		</Collapsible>
	);
}
