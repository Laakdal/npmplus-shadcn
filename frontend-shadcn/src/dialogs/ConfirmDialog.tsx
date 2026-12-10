import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { type ReactNode, useState } from "react";
import { Alert, AlertDescription } from "src/components/ui/alert";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "src/components/ui/alert-dialog";
import { Button } from "src/components/ui/button";
import { Spinner } from "src/components/ui/spinner";
import { T } from "src/locale";

interface ShowProps {
	title: ReactNode;
	children: ReactNode;
	confirmLabel: ReactNode;
	cancelLabel?: ReactNode;
	/** The dialog stays open and shows the message if this throws. */
	onConfirm: () => Promise<void>;
}

const ConfirmDialog = EasyModal.create(
	({ title, children, confirmLabel, cancelLabel, onConfirm, remove }: ShowProps & InnerModalProps) => {
		const [open, setOpen] = useState(true);
		const [error, setError] = useState("");
		const [isSubmitting, setIsSubmitting] = useState(false);

		const confirm = async () => {
			setIsSubmitting(true);
			setError("");
			try {
				await onConfirm();
				setOpen(false);
			} catch (err) {
				setError(err instanceof Error ? err.message : String(err));
			}
			setIsSubmitting(false);
		};

		return (
			<AlertDialog open={open} onOpenChange={setOpen} onOpenChangeComplete={(isOpen) => !isOpen && remove()}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{title}</AlertDialogTitle>
						<AlertDialogDescription render={<div />} className="min-w-0 wrap-anywhere">
							{children}
						</AlertDialogDescription>
					</AlertDialogHeader>
					{error && (
						<Alert variant="destructive">
							<AlertDescription>
								<T id={error} />
							</AlertDescription>
						</Alert>
					)}
					<AlertDialogFooter>
						<AlertDialogCancel disabled={isSubmitting}>
							{cancelLabel ?? <T id="cancel" />}
						</AlertDialogCancel>
						<Button variant="destructive" disabled={isSubmitting} onClick={confirm}>
							{isSubmitting && <Spinner />}
							{confirmLabel}
						</Button>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		);
	},
);

export const showConfirmDialog = (props: ShowProps): void => {
	EasyModal.show(ConfirmDialog, props);
};
