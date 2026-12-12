import { IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Button } from "src/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "src/components/ui/dialog";
import { intl } from "src/locale";

export function DialogShell({
	open,
	onOpenChange,
	remove,
	children,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	remove: () => void;
	children: ReactNode;
}) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange} onOpenChangeComplete={(isOpen) => !isOpen && remove()}>
			<DialogContent
				showCloseButton={false}
				className="top-0 left-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none bg-dialog p-1.5 ring-border sm:max-w-none md:top-1/2 md:left-1/2 md:h-auto md:max-h-[calc(100dvh-48px)] md:w-[672px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl md:shadow-xl data-nested-dialog-open:after:absolute data-nested-dialog-open:after:inset-0 data-nested-dialog-open:after:bg-black/50"
			>
				{children}
			</DialogContent>
		</Dialog>
	);
}

export function DialogPanel({
	title,
	alert,
	footer,
	children,
}: {
	title: ReactNode;
	alert?: ReactNode;
	footer?: { start: ReactNode; end: ReactNode };
	children?: ReactNode;
}) {
	return (
		<>
			<div
				data-slot="form-frame"
				className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-card ring-1 ring-divider"
			>
				<div className="flex shrink-0 items-center justify-between px-4.5 py-4">
					<DialogTitle className="text-base/6 font-medium">{title}</DialogTitle>
					<DialogClose
						render={
							<Button
								variant="ghost"
								size="icon-sm"
								className="-my-1"
								aria-label={intl.formatMessage({ id: "action.close" })}
							/>
						}
					>
						<IconX />
					</DialogClose>
				</div>
				{alert}
				{children}
			</div>
			{footer && (
				<div className="flex shrink-0 justify-between gap-2 pt-1.75">
					{footer.start}
					<div className="flex gap-2">{footer.end}</div>
				</div>
			)}
		</>
	);
}
