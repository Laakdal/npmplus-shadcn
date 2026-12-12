import type { ReactNode } from "react";

interface Props {
	title: ReactNode;
	description?: ReactNode;
	actions?: ReactNode;
}
export function PageHeader({ title, description, actions }: Props) {
	return (
		<div className="mb-6 flex items-start justify-between gap-4">
			<div className="flex flex-col gap-2">
				<h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
				{description && <p className="text-sm/[21px] text-muted-foreground">{description}</p>}
			</div>
			{actions && <div className="flex min-h-9 items-center gap-2">{actions}</div>}
		</div>
	);
}
