import type { ReactNode } from "react";

interface Props {
	title: ReactNode;
	actions?: ReactNode;
}
export function PageHeader({ title, actions }: Props) {
	return (
		<div className="mb-6 flex min-h-9 items-center justify-between gap-4">
			<h1 className="text-3xl font-semibold tracking-[-0.16px]">{title}</h1>
			{actions && <div className="flex items-center gap-2">{actions}</div>}
		</div>
	);
}
