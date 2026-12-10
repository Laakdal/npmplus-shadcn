import { cn } from "cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "src/components/ui/tooltip";
import { T } from "src/locale";

interface Props {
	enabled: boolean;
	online?: boolean;
	error?: string | null;
}
export function StatusDot({ enabled, online, error }: Props) {
	const status = !enabled ? "disabled" : online ? "online" : "offline";
	const content = (
		<>
			<span
				aria-hidden
				className={cn(
					"size-2 rounded-full",
					{ online: "bg-green-500", offline: "bg-red-500", disabled: "bg-neutral-500" }[status],
				)}
			/>
			<T id={status} />
		</>
	);

	if (!error) {
		return <span className="inline-flex items-center gap-2">{content}</span>;
	}

	return (
		<Tooltip>
			<TooltipTrigger className="inline-flex cursor-help items-center gap-2 rounded-sm underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
				{content}
			</TooltipTrigger>
			<TooltipContent className="max-w-md font-mono wrap-break-word whitespace-pre-wrap">{error}</TooltipContent>
		</Tooltip>
	);
}
