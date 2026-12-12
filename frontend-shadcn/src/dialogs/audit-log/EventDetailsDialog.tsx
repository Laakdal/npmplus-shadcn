import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { useState } from "react";
import { AuditEvent } from "src/components/AuditEvent";
import { Loading } from "src/components/Loading";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Button } from "src/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "src/components/ui/dialog";
import { useLocaleState } from "src/context";
import { useAuditLog } from "src/hooks";
import { formatDateTime, T } from "src/locale";

const EventDetailsDialog = EasyModal.create(({ eventId, remove }: { eventId: number } & InnerModalProps) => {
	const [open, setOpen] = useState(true);
	const { locale } = useLocaleState();
	const { data, error } = useAuditLog(eventId);

	return (
		<Dialog open={open} onOpenChange={setOpen} onOpenChangeComplete={(isOpen) => !isOpen && remove()}>
			<DialogContent className="sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>
						<T id="action.view-details" />
					</DialogTitle>
				</DialogHeader>
				{error && (
					<Alert variant="destructive">
						<AlertDescription>
							<T id={error.message} />
						</AlertDescription>
					</Alert>
				)}
				{!data && !error && <Loading />}
				{data && (
					<div className="min-w-0 space-y-3">
						<AuditEvent event={data} />
						<p className="text-sm text-muted-foreground">
							{data.user?.name} · {formatDateTime(data.createdOn, locale)}
						</p>
						<pre className="max-h-[50vh] overflow-auto rounded-lg border bg-muted p-4 font-mono text-xs">
							{JSON.stringify(data.meta, null, 2)}
						</pre>
					</div>
				)}
				<DialogFooter>
					<DialogClose render={<Button variant="outline" />}>
						<T id="action.close" />
					</DialogClose>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
});

export const showEventDetailsDialog = (eventId: number): void => {
	EasyModal.show(EventDetailsDialog, { eventId });
};
