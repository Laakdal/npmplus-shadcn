import { IconChevronDown } from "@tabler/icons-react";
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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "src/components/ui/collapsible";
import { DialogClose } from "src/components/ui/dialog";
import { Spinner } from "src/components/ui/spinner";
import { DialogPanel, DialogShell } from "src/dialogs/DialogShell";
import { T } from "src/locale";
import { MANAGE, type Section } from "src/modules/Permissions";

export interface FormCardDef<Values> {
	id: string;
	title: ReactNode;
	summary: ReactNode;
	fields: string[];
	changes: (values: Values) => number;
	badge?: (count: number) => ReactNode;
	content: ReactNode;
}

const badgeOf = <Values,>(card: FormCardDef<Values>, values: Values) => {
	const count = card.changes(values);
	return count > 0 && (card.badge ? card.badge(count) : <T id="section.customized" data={{ count }} />);
};

interface Props<Values> {
	title: ReactNode;
	section?: Section;
	main: ReactNode;
	cards?: FormCardDef<Values>[];
	foldCards?: boolean;
	extraActions?: (formik: FormikProps<Values>) => ReactNode;
	initialValues: Values | undefined;
	loadError?: Error | null;
	onSubmit: (values: Values) => Promise<void>;
	remove: () => void;
}

function ErrorMessage({ error }: { error: { message: string; payload?: { debug?: { stack?: string[] } } } }) {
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

function AdditionalSettings({
	fold,
	open,
	onOpenChange,
	total,
	children,
}: {
	fold?: boolean;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	total: number;
	children: ReactNode;
}) {
	if (!fold) return children;
	return (
		<Collapsible open={open} onOpenChange={onOpenChange}>
			<CollapsibleTrigger className="group flex cursor-pointer items-center gap-1 rounded-sm text-sm/[21px] font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
				<T id="section.additional" />
				{total > 0 && (
					<span>
						(<T id="section.customized" data={{ count: total }} />)
					</span>
				)}
				<IconChevronDown className="size-3 transition-[rotate] duration-200 ease-out group-data-panel-open:rotate-180" />
			</CollapsibleTrigger>
			<CollapsibleContent
				keepMounted
				className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-300 ease-out data-ending-style:h-0 data-starting-style:h-0"
			>
				<p className="pt-1.5 pb-3 text-sm text-muted-foreground">
					<T id="section.additional.description" />
				</p>
				{children}
			</CollapsibleContent>
		</Collapsible>
	);
}

function SaveButton({ busy }: { busy: boolean }) {
	return (
		<Button type="submit" disabled={busy}>
			{busy && <Spinner />}
			<T id="save-changes" />
		</Button>
	);
}

async function commitTypedText() {
	if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
	await new Promise((resolve) => setTimeout(resolve));
}

function FormBody<Values extends FormikValues>({
	formik,
	title,
	main,
	cards,
	section,
	extraActions,
	foldCards,
}: Required<Pick<Props<Values>, "cards">> &
	Pick<Props<Values>, "title" | "main" | "section" | "extraActions" | "foldCards"> & {
		formik: FormikProps<Values>;
	}) {
	const [open, setOpen] = useState(() =>
		cards.filter((card) => card.changes(formik.initialValues) > 0).map(({ id }) => id),
	);
	const [cardsShown, setCardsShown] = useState(!foldCards || open.length > 0);
	const total = cards.reduce((sum, card) => sum + card.changes(formik.values), 0);
	const formRef = useRef<HTMLFormElement>(null);
	const hasError = (fields: string[], errors: object, touched?: object) =>
		fields.some((field) => getIn(errors, field) && (!touched || getIn(touched, field)));

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		if (formik.isSubmitting) return;
		await commitTypedText();
		const errors = await formik.validateForm();
		const withErrors = cards.filter(({ fields }) => hasError(fields, errors)).map(({ id }) => id);
		if (withErrors.length) {
			setOpen((current) => [...new Set([...current, ...withErrors])]);
			setCardsShown(true);
		}
		await formik.submitForm();
		requestAnimationFrame(() =>
			formRef.current?.querySelector("[aria-invalid=true]")?.scrollIntoView({ block: "center" }),
		);
	};

	return (
		<form ref={formRef} noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
			<DialogPanel
				title={title}
				alert={formik.status?.error && <ErrorMessage error={formik.status.error} />}
				footer={{
					start: (
						<DialogClose render={<Button variant="ghost" />} disabled={formik.isSubmitting}>
							<T id="cancel" />
						</DialogClose>
					),
					end: (
						<>
							{extraActions?.(formik)}
							{section ? (
								<HasPermission section={section} permission={MANAGE} hideError>
									<SaveButton busy={formik.isSubmitting} />
								</HasPermission>
							) : (
								<SaveButton busy={formik.isSubmitting} />
							)}
						</>
					),
				}}
			>
				<div data-slot="form-body" className="min-h-0 flex-1 overflow-y-auto">
					<div className="space-y-6 px-4.5 pt-0.5 pb-4.5">
						<div className="space-y-5">{main}</div>
						{cards.length > 0 && (
							<AdditionalSettings
								fold={foldCards}
								open={cardsShown}
								onOpenChange={setCardsShown}
								total={total}
							>
								<FormCards>
									{cards.map((card) => (
										<FormCard
											key={card.id}
											title={card.title}
											summary={card.summary}
											badge={badgeOf(card, formik.values)}
											hasError={hasError(card.fields, formik.errors, formik.touched)}
											open={open.includes(card.id)}
											onOpenChange={(isOpen) =>
												setOpen((current) =>
													isOpen
														? [...current, card.id]
														: current.filter((other) => other !== card.id),
												)
											}
										>
											{card.content}
										</FormCard>
									))}
								</FormCards>
							</AdditionalSettings>
						)}
					</div>
				</div>
			</DialogPanel>
		</form>
	);
}

export function FormDialog<Values extends FormikValues>({
	title,
	section,
	main,
	cards = [],
	foldCards,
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
		<DialogShell open={open} onOpenChange={onOpenChange} remove={remove}>
			{initialValues ? (
				<Formik innerRef={formikRef} initialValues={initialValues} onSubmit={submit}>
					{(formik) => (
						<FormBody
							formik={formik}
							title={title}
							main={main}
							cards={cards}
							section={section}
							extraActions={extraActions}
							foldCards={foldCards}
						/>
					)}
				</Formik>
			) : (
				<DialogPanel title={title} alert={loadError && <ErrorMessage error={loadError} />}>
					{!loadError && <Loading />}
				</DialogPanel>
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
		</DialogShell>
	);
}
