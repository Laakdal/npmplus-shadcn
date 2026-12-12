import { IconX } from "@tabler/icons-react";
import { Formik, type FormikProps, type FormikValues, getIn } from "formik";
import { type FormEvent, type ReactNode, useRef, useState } from "react";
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
import { ScrollArea } from "src/components/ui/scroll-area";
import { Spinner } from "src/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "src/components/ui/tabs";
import { intl, T } from "src/locale";
import { MANAGE, type Section } from "src/modules/Permissions";

export interface FormTab {
	id: string;
	label: ReactNode;
	/** Formik names in this tab, so that it can point out its errors. */
	fields: string[];
	content: ReactNode;
}

interface Props<Values> {
	title: ReactNode;
	section: Section;
	tabs: FormTab[];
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
	tabs,
	section,
}: Pick<Props<Values>, "tabs" | "section"> & { formik: FormikProps<Values> }) {
	const [activeTab, setActiveTab] = useState(tabs[0].id);

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		if (formik.isSubmitting) return;
		// A field may still hold typed text that it adds when it loses focus, such as a domain without Enter.
		if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
		await new Promise((resolve) => setTimeout(resolve));
		const errors = await formik.validateForm();
		const tabWithError = tabs.find(({ fields }) => fields.some((field) => getIn(errors, field)));
		if (tabWithError) setActiveTab(tabWithError.id);
		await formik.submitForm();
	};

	return (
		<form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
			<Tabs value={activeTab} onValueChange={setActiveTab} className="min-h-0 flex-1 gap-0">
				<div className="shrink-0 overflow-x-auto border-b px-3">
					<TabsList variant="line" className="h-10! gap-0 sm:gap-2">
						{tabs.map(({ id, label, fields }) => (
							<TabsTrigger
								key={id}
								value={id}
								className="px-1.5 after:bottom-[-3px]! after:bg-primary sm:px-2"
							>
								{label}
								{fields.some(
									(field) => getIn(formik.errors, field) && getIn(formik.touched, field),
								) && (
									<span className="size-1.5 rounded-full bg-destructive">
										<span className="sr-only">
											<T id="tab-has-errors" />
										</span>
									</span>
								)}
							</TabsTrigger>
						))}
					</TabsList>
				</div>
				{formik.status?.error && <ErrorMessage error={formik.status.error} />}
				{tabs.map(({ id, content }) => (
					<TabsContent key={id} value={id} keepMounted tabIndex={-1} className="flex min-h-0 flex-col">
						<ScrollArea className="min-h-0 flex-1">
							<div className="p-5">{content}</div>
						</ScrollArea>
					</TabsContent>
				))}
			</Tabs>
			<div className="flex shrink-0 justify-end gap-2 border-t px-5 py-3">
				<DialogClose render={<Button variant="outline" />} disabled={formik.isSubmitting}>
					<T id="cancel" />
				</DialogClose>
				<HasPermission section={section} permission={MANAGE} hideError>
					<Button type="submit" disabled={formik.isSubmitting}>
						{formik.isSubmitting && <Spinner />}
						<T id="save" />
					</Button>
				</HasPermission>
			</div>
		</form>
	);
}

export function FormDialog<Values extends FormikValues>({
	title,
	section,
	tabs,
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
				className="top-0 left-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 sm:max-w-none md:top-1/2 md:left-1/2 md:h-[min(720px,85dvh)] md:w-[760px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl data-nested-dialog-open:after:absolute data-nested-dialog-open:after:inset-0 data-nested-dialog-open:after:bg-black/50"
			>
				<div className="flex shrink-0 items-center justify-between px-5 pt-4 pb-2">
					<DialogTitle className="font-semibold">{title}</DialogTitle>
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
						{(formik) => <FormBody formik={formik} tabs={tabs} section={section} />}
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
