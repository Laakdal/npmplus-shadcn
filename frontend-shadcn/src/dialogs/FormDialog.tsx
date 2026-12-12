import { IconX } from "@tabler/icons-react";
import { Formik, type FormikProps, type FormikValues, getIn } from "formik";
import { type FormEvent, type ReactNode, useRef, useState } from "react";
import { FormCard, FormCards } from "src/components/form/FormCard";
import { HasPermission } from "src/components/HasPermission";
import { Loading } from "src/components/Loading";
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
import { Dialog, DialogClose, DialogContent, DialogTitle } from "src/components/ui/dialog";
import { Spinner } from "src/components/ui/spinner";
import { intl, T } from "src/locale";
import { MANAGE, type Section } from "src/modules/Permissions";

export const customized = (count: number) => count > 0 && <T id="section.customized" data={{ count }} />;

export interface FormCardDef<Values> {
	id: string;
	title: ReactNode;
	summary: ReactNode;
	/** Formik names in this card, so that it can open on and point out their errors. */
	fields: string[];
	/** What differs from a new item, or nothing while it uses the defaults. */
	badge: (values: Values) => ReactNode;
	content: ReactNode;
}

interface Props<Values> {
	title: ReactNode;
	section: Section;
	/** Always shown, above the cards. */
	main: ReactNode;
	cards?: FormCardDef<Values>[];
	/** More buttons beside Save, such as a test */
	extraActions?: (formik: FormikProps<Values>) => ReactNode;
	/** Leave undefined while loading. Later changes are ignored, so a refresh can't overwrite input. */
	initialValues: Values | undefined;
	loadError?: Error | null;
	/** The popup closes when this resolves. If it throws, it stays open and shows the reason. */
	onSubmit: (values: Values) => Promise<void>;
	remove: () => void;
}

function ErrorMessage({ error }: { error: any }) {
	const stack: string[] | undefined = error.payload?.debug?.stack;
	return (
		<Alert variant="destructive" className="max-h-40 shrink-0 overflow-y-auto rounded-none border-x-0 border-t-0">
			<AlertDescription className="wrap-anywhere">
				<T id={error.message} />
				{stack && <pre className="mt-2 text-xs whitespace-pre-wrap">{stack.join("\n")}</pre>}
			</AlertDescription>
		</Alert>
	);
}

function FormBody<Values extends FormikValues>({
	formik,
	main,
	cards,
	section,
	extraActions,
}: Required<Pick<Props<Values>, "cards">> &
	Pick<Props<Values>, "main" | "section" | "extraActions"> & { formik: FormikProps<Values> }) {
	const [open, setOpen] = useState(() =>
		cards.filter((card) => card.badge(formik.initialValues)).map(({ id }) => id),
	);
	const formRef = useRef<HTMLFormElement>(null);
	const hasError = (fields: string[], errors: object, touched?: object) =>
		fields.some((field) => getIn(errors, field) && (!touched || getIn(touched, field)));

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		if (formik.isSubmitting) return;
		// A field may still hold typed text that it adds when it loses focus, such as a domain without Enter.
		if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
		await new Promise((resolve) => setTimeout(resolve));
		const errors = await formik.validateForm();
		const withErrors = cards.filter(({ fields }) => hasError(fields, errors)).map(({ id }) => id);
		if (withErrors.length) setOpen((current) => [...new Set([...current, ...withErrors])]);
		await formik.submitForm();
		requestAnimationFrame(() =>
			formRef.current?.querySelector("[aria-invalid=true]")?.scrollIntoView({ block: "center" }),
		);
	};

	return (
		<form ref={formRef} noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
			{formik.status?.error && <ErrorMessage error={formik.status.error} />}
			<div
				data-slot="form-body"
				className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]"
			>
				<div className="space-y-6 px-4.5 pt-1 pb-4.5">
					<div className="space-y-5">{main}</div>
					{cards.length > 0 && (
						<FormCards>
							{cards.map(({ id, title, summary, fields, badge, content }) => (
								<FormCard
									key={id}
									title={title}
									summary={summary}
									badge={badge(formik.values)}
									hasError={hasError(fields, formik.errors, formik.touched)}
									open={open.includes(id)}
									onOpenChange={(isOpen) =>
										setOpen((current) =>
											isOpen ? [...current, id] : current.filter((other) => other !== id),
										)
									}
								>
									{content}
								</FormCard>
							))}
						</FormCards>
					)}
				</div>
			</div>
			<div className="flex shrink-0 justify-between gap-2 pt-1.75">
				<DialogClose render={<Button variant="ghost" />} disabled={formik.isSubmitting}>
					<T id="cancel" />
				</DialogClose>
				<div className="flex gap-2">
					{extraActions?.(formik)}
					<HasPermission section={section} permission={MANAGE} hideError>
						<Button type="submit" disabled={formik.isSubmitting}>
							{formik.isSubmitting && <Spinner />}
							<T id="save" />
						</Button>
					</HasPermission>
				</div>
			</div>
		</form>
	);
}

export function FormDialog<Values extends FormikValues>({
	title,
	section,
	main,
	cards = [],
	extraActions,
	initialValues,
	loadError,
	onSubmit,
	remove,
}: Props<Values>) {
	const [open, setOpen] = useState(true);
	const [isWarning, setIsWarning] = useState(false);
	const formikRef = useRef<FormikProps<Values>>(null);

	const onOpenChange = () => {
		const formik = formikRef.current;
		if (formik?.isSubmitting) return;
		if (formik?.dirty || formik?.status?.draft) {
			setIsWarning(true);
		} else {
			setOpen(false);
		}
	};

	const submit = async (values: Values) => {
		const setError = (error: unknown) => formikRef.current?.setStatus({ ...formikRef.current.status, error });
		setError(undefined);
		try {
			await onSubmit(values);
			setOpen(false);
		} catch (error) {
			setError(error);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange} onOpenChangeComplete={(isOpen) => !isOpen && remove()}>
			<DialogContent
				showCloseButton={false}
				className="top-0 left-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none bg-dialog p-1.5 ring-border sm:max-w-none md:top-1/2 md:left-1/2 md:h-auto md:max-h-[calc(100dvh-48px)] md:w-[672px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl md:shadow-xl data-nested-dialog-open:after:absolute data-nested-dialog-open:after:inset-0 data-nested-dialog-open:after:bg-black/50"
			>
				<div className="flex shrink-0 items-center justify-between px-4.5 pt-4 pb-4">
					<DialogTitle className="text-base/6 font-medium">{title}</DialogTitle>
					<DialogClose
						render={
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label={intl.formatMessage({ id: "action.close" })}
							/>
						}
					>
						<IconX />
					</DialogClose>
				</div>
				{initialValues ? (
					<Formik innerRef={formikRef} initialValues={initialValues} onSubmit={submit}>
						{(formik) => (
							<FormBody
								formik={formik}
								main={main}
								cards={cards}
								section={section}
								extraActions={extraActions}
							/>
						)}
					</Formik>
				) : loadError ? (
					<ErrorMessage error={loadError} />
				) : (
					<Loading />
				)}
				{/* Nested, so that Escape and clicks on the warning don't reach the form's popup. */}
				<AlertDialog open={isWarning} onOpenChange={setIsWarning}>
					<AlertDialogContent>
						<AlertDialogHeader>
							<AlertDialogTitle>
								<T id="unsaved.title" />
							</AlertDialogTitle>
							<AlertDialogDescription>
								<T id="unsaved.description" />
							</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel>
								<T id="unsaved.keep" />
							</AlertDialogCancel>
							<Button
								variant="destructive"
								onClick={() => {
									setIsWarning(false);
									setOpen(false);
								}}
							>
								<T id="unsaved.discard" />
							</Button>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
			</DialogContent>
		</Dialog>
	);
}
