import { IconX } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { Form, Formik } from "formik";
import { QRCodeSVG } from "qrcode.react";
import { type ReactNode, useId, useState } from "react";
import {
	disable2FA,
	enable2FA,
	get2FAStatus,
	regenerateBackupCodes,
	start2FASetup,
	type TwoFactorSetupResponse,
} from "src/api/backend";
import { TextField } from "src/components/form/TextField";
import { Loading } from "src/components/Loading";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Badge } from "src/components/ui/badge";
import { Button } from "src/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "src/components/ui/dialog";
import { Input } from "src/components/ui/input";
import { Spinner } from "src/components/ui/spinner";
import { Frame, formDialogClassName } from "src/dialogs/FormDialog";
import { intl, T } from "src/locale";
import { validateString } from "src/modules/Validations";

/** The original's steps: its status, then setting up, saving backup codes, turning off or renewing the codes. */
type Step =
	| { name: "status" }
	| { name: "setup"; setup: TwoFactorSetupResponse }
	| { name: "backup"; codes: string[] }
	| { name: "disable" }
	| { name: "regenerate" };

const formId = "two-factor-code";

function CodeForm({
	label,
	maxLength,
	onSubmit,
	children,
}: {
	label: string;
	maxLength: 6 | 8;
	onSubmit: (code: string) => Promise<void>;
	children?: ReactNode;
}) {
	return (
		<Formik initialValues={{ code: "" }} onSubmit={({ code }) => onSubmit(code)}>
			<Form id={formId} noValidate className="space-y-4">
				{children}
				<TextField
					name="code"
					label={<T id={label} />}
					placeholder="000000"
					inputMode={maxLength === 6 ? "numeric" : undefined}
					validate={validateString(6, maxLength)}
				/>
			</Form>
		</Formik>
	);
}

const TwoFactorDialog = EasyModal.create(({ remove }: InnerModalProps) => {
	const [open, setOpen] = useState(true);
	const [step, setStep] = useState<Step>({ name: "status" });
	const status = useQuery({ queryKey: ["two-factor"], queryFn: () => get2FAStatus("me"), gcTime: 0 });
	const secretId = useId();
	const [error, setError] = useState<string>();
	const [busy, setBusy] = useState(false);

	/** Runs a call to NPMplus and shows its error, as the original does, in a banner above the step. */
	const run = async (call: () => Promise<void>) => {
		setError(undefined);
		setBusy(true);
		try {
			await call();
		} catch (err) {
			setError(err instanceof Error ? err.message : String(err));
		}
		setBusy(false);
	};

	const toStatus = () => {
		setError(undefined);
		setStep({ name: "status" });
		status.refetch();
	};
	const submit = (label: string, destructive = false) => (
		<Button type="submit" form={formId} disabled={busy} variant={destructive ? "destructive" : "default"}>
			{busy && <Spinner />}
			<T id={label} />
		</Button>
	);
	const cancel = (
		<Button variant="ghost" disabled={busy} onClick={toStatus}>
			<T id="cancel" />
		</Button>
	);

	let content: ReactNode = <Loading />;
	let buttons: ReactNode = null;
	if (step.name === "status" && status.data && !status.isFetching) {
		const { enabled, backupCodesRemaining } = status.data;
		content = (
			<div className="space-y-2">
				<div className="flex items-center justify-between gap-3">
					<span className="font-medium">
						<T id="2fa.status" />
					</span>
					<Badge variant={enabled ? "default" : "secondary"}>
						<T id={enabled ? "2fa.enabled" : "2fa.disabled"} />
					</Badge>
				</div>
				{enabled && (
					<p className="text-sm text-muted-foreground">
						<T id="2fa.backup-codes-remaining" data={{ count: backupCodesRemaining }} />
					</p>
				)}
			</div>
		);
		buttons = enabled ? (
			<>
				<Button variant="outline" onClick={() => setStep({ name: "regenerate" })}>
					<T id="2fa.regenerate-backup" />
				</Button>
				<Button variant="destructive" onClick={() => setStep({ name: "disable" })}>
					<T id="2fa.disable" />
				</Button>
			</>
		) : (
			<Button
				disabled={busy}
				onClick={() => run(async () => setStep({ name: "setup", setup: await start2FASetup("me") }))}
			>
				{busy && <Spinner />}
				<T id="2fa.enable" />
			</Button>
		);
	} else if (step.name === "setup") {
		content = (
			<CodeForm
				label="2fa.enter-code"
				maxLength={6}
				onSubmit={(code) =>
					run(async () => setStep({ name: "backup", codes: (await enable2FA("me", code)).backupCodes }))
				}
			>
				<p className="text-sm text-muted-foreground">
					<T id="2fa.setup-instructions" />
				</p>
				<div className="flex justify-center">
					<QRCodeSVG
						value={step.setup.otpauthUrl}
						size={256}
						marginSize={4}
						role="img"
						aria-label={intl.formatMessage({ id: "2fa.setup-instructions" })}
						className="rounded-md"
					/>
				</div>
				<div className="space-y-2">
					<label htmlFor={secretId} className="block text-sm font-medium">
						<T id="2fa.secret-key" />
					</label>
					<Input
						id={secretId}
						readOnly
						value={step.setup.secret}
						className="font-mono"
						onClick={(event) => event.currentTarget.select()}
					/>
				</div>
			</CodeForm>
		);
		buttons = submit("2fa.verify-enable");
	} else if (step.name === "backup") {
		content = (
			<div className="space-y-4">
				<Alert>
					<AlertDescription>
						<T id="2fa.backup-warning" />
					</AlertDescription>
				</Alert>
				<ul aria-label={intl.formatMessage({ id: "2fa.backup-warning" })} className="grid grid-cols-2 gap-2">
					{step.codes.map((code) => (
						<li key={code} className="rounded-md bg-muted p-2 text-center font-mono text-sm">
							{code}
						</li>
					))}
				</ul>
			</div>
		);
		buttons = (
			<Button onClick={toStatus}>
				<T id="2fa.done" />
			</Button>
		);
	} else if (step.name === "disable") {
		content = (
			<CodeForm
				label="2fa.enter-code-disable"
				maxLength={8}
				onSubmit={(code) =>
					run(async () => {
						await disable2FA("me", code);
						toStatus();
					})
				}
			>
				<Alert>
					<AlertDescription>
						<T id="2fa.disable-warning" />
					</AlertDescription>
				</Alert>
			</CodeForm>
		);
		buttons = submit("2fa.disable-confirm", true);
	} else if (step.name === "regenerate") {
		content = (
			<CodeForm
				label="2fa.enter-code"
				maxLength={8}
				onSubmit={(code) =>
					run(async () =>
						setStep({ name: "backup", codes: (await regenerateBackupCodes("me", code)).backupCodes }),
					)
				}
			>
				<p className="text-sm text-muted-foreground">
					<T id="2fa.regenerate-instructions" />
				</p>
			</CodeForm>
		);
		buttons = submit("2fa.regenerate");
	}

	const leftButton = ["setup", "disable", "regenerate"].includes(step.name) ? (
		cancel
	) : (
		<DialogClose render={<Button variant="ghost" />}>
			<T id="action.close" />
		</DialogClose>
	);

	return (
		<Dialog open={open} onOpenChange={setOpen} onOpenChangeComplete={(isOpen) => !isOpen && remove()}>
			<DialogContent showCloseButton={false} className={formDialogClassName}>
				<Frame>
					<div className="flex shrink-0 items-center justify-between px-4.5 py-4">
						<DialogTitle className="text-base/6 font-medium">
							<T id="2fa.title" />
						</DialogTitle>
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
					{(error ?? status.error?.message) && (
						<Alert variant="destructive" className="shrink-0 rounded-none border-x-0 border-t-0">
							<AlertDescription className="wrap-anywhere">
								<T id={error ?? status.error?.message ?? ""} />
							</AlertDescription>
						</Alert>
					)}
					<div className="min-h-0 flex-1 overflow-y-auto px-4.5 pt-0.5 pb-4.5">{content}</div>
				</Frame>
				<div className="flex shrink-0 justify-between gap-2 pt-1.75">
					{leftButton}
					<div className="flex gap-2">{buttons}</div>
				</div>
			</DialogContent>
		</Dialog>
	);
});

export const showTwoFactorDialog = (): void => {
	EasyModal.show(TwoFactorDialog);
};
