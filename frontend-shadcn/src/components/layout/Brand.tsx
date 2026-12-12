import { cn } from "cn";
import { Link } from "react-router-dom";

interface Props {
	className?: string;
	onClick?: () => void;
}
export function Brand({ className, onClick }: Props) {
	return (
		<Link to="/" onClick={onClick} className={cn("flex items-center gap-2 text-base font-semibold", className)}>
			<img src="/images/logo-no-text.svg" alt="NPMplus" className="size-7" />
			<span aria-hidden className="group-data-[collapsible=icon]:hidden">
				NPMplus
			</span>
		</Link>
	);
}
