import { useMutation, useQueryClient } from "@tanstack/react-query";
import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { useEffect, useState } from "react";
import { renewCertificate } from "src/api/backend";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Button } from "src/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "src/components/ui/dialog";
import { Spinner } from "src/components/ui/spinner";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";

/** Renews as soon as it opens, as the original does, and stays open only to show a failure. */
const RenewCertificateDialog = EasyModal.create(({ id, remove }: { id: number } & InnerModalProps) => {
	const [open, setOpen] = useState(true);
	const queryClient = useQueryClient();
	const { mutate, isPending, error } = useMutation({
		mutationFn: () => renewCertificate(id),
		onSuccess: () => {
			showObjectSuccess("certificate", "renewed");
			setOpen(false);
		},
		onSettled: () => queryClient.invalidateQueries({ queryKey: ["certificates"] }),
	});
	useEffect(() => mutate(), [mutate]);
	const stack: string[] | undefined = (error as { payload?: { debug?: { stack?: string[] } } })?.payload?.debug
		?.stack;

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => !isPending && setOpen(next)}
			onOpenChangeComplete={(isOpen) => !isOpen && remove()}
		>
			<DialogContent className="sm:max-w-lg" showCloseButton={!isPending}>
				<DialogHeader>
					<DialogTitle>
						<T id="certificate.renew" />
					</DialogTitle>
				</DialogHeader>
				{isPending && (
					<p className="flex items-center gap-2 text-sm text-muted-foreground">
						<Spinner />
						<T id="certificate.renewing" />
					</p>
				)}
				{error && (
					<Alert variant="destructive">
						<AlertDescription className="wrap-anywhere">
							<T id={error.message} />
							{stack && <pre className="mt-2 text-xs whitespace-pre-wrap">{stack.join("\n")}</pre>}
						</AlertDescription>
					</Alert>
				)}
				<DialogFooter>
					<DialogClose render={<Button variant="outline" />} disabled={isPending}>
						<T id="action.close" />
					</DialogClose>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
});

export const showRenewCertificateDialog = (id: number): void => {
	EasyModal.show(RenewCertificateDialog, { id });
};
