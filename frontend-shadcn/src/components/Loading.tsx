import { cn } from "cn";
import { Spinner } from "src/components/ui/spinner";
import { T } from "src/locale";

interface Props {
	fullPage?: boolean;
}
export function Loading({ fullPage }: Props) {
	return (
		<div
			className={cn(
				"flex flex-col items-center justify-center gap-3 text-muted-foreground",
				fullPage ? "min-h-svh" : "py-16",
			)}
		>
			{fullPage && <img src="/images/logo-no-text.svg" alt="" className="size-12" />}
			<Spinner aria-hidden role="presentation" className="size-5" />
			<p>
				<T id="loading" />
			</p>
		</div>
	);
}
