import { IconChevronDown, IconX } from "@tabler/icons-react";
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
import { Dialog, DialogClose, DialogContent, DialogTitle } from "src/components/ui/dialog";
import { Spinner } from "src/components/ui/spinner";
import { intl, T } from "src/locale";
import { MANAGE, type Section } from "src/modules/Permissions";

export interface FormCardDef<Values> {
	id: string;
	title: ReactNode;
	summary: ReactNode;
	/** Formik names in this card, so that it can open on and point out their errors. */
	fields: string[];
	/** How many settings differ from a new item. The badge says "N customized" unless `badge` says otherwise. */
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
	/** Who may save. Without it anyone may, as in popups about your own account. */
	section?: Section;
	/** Always shown, above the cards. */
	main: ReactNode;
	cards?: FormCardDef<Values>[];
	/** Puts the cards under one "Additional settings" line that folds, as Cloudflare does for optional settings */
	foldCards?: boolean;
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

/** The popup's look, for popups that aren't one form, such as two-factor setup. */
export const formDialogClassName =
	"top-0 left-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none bg-dialog p-1.5 ring-border sm:max-w-none md:top-1/2 md:left-1/2 md:h-auto md:max-h-[calc(100dvh-48px)] md:w-[672px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl md:shadow-xl data-nested-dialog-open:after:absolute data-nested-dialog-open:after:inset-0 data-nested-dialog-open:after:bg-black/50";

/** The inner box that holds a popup's title and body, with its buttons below. */
export function Frame({ children }: { children: ReactNode }) {
	return (
		<div
			data-slot="form-frame"
			className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-card ring-1 ring-divider"
		>
			{children}
		</div>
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

function FormBody<Values extends FormikValues>({
	formik,
	header,
	main,
	cards,
	section,
	extraActions,
	foldCards,
}: Required<Pick<Props<Values>, "cards">> &
	Pick<Props<Values>, "main" | "section" | "extraActions" | "foldCards"> & {
		formik: FormikProps<Values>;
		header: ReactNode;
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
		// A field may still hold typed text that it adds when it loses focus, such as a domain without Enter.
		if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
		await new Promise((resolve) => setTimeout(resolve));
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
			<Frame>
				{header}
				{formik.status?.error && <ErrorMessage error={formik.status.error} />}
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
			</Frame>
			<div className="flex shrink-0 justify-between gap-2 pt-1.75">
				<DialogClose render={<Button variant="ghost" />} disabled={formik.isSubmitting}>
					<T id="cancel" />
				</DialogClose>
				<div className="flex gap-2">
					{extraActions?.(formik)}
					{section ? (
						<HasPermission section={section} permission={MANAGE} hideError>
							<SaveButton busy={formik.isSubmitting} />
						</HasPermission>
					) : (
						<SaveButton busy={formik.isSubmitting} />
					)}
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
	foldCards,
	extraActions,
	initialValues,
	loadError,
	onSubmit,
	remove,
}: Props<Values>) {
	const [open, setOpen] = useState(true);
	const header = (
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
	);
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
			<DialogContent showCloseButton={false} className={formDialogClassName}>
				{initialValues ? (
					<Formik innerRef={formikRef} initialValues={initialValues} onSubmit={submit}>
						{(formik) => (
							<FormBody
								formik={formik}
								header={header}
								main={main}
								cards={cards}
								section={section}
								extraActions={extraActions}
								foldCards={foldCards}
							/>
						)}
					</Formik>
				) : (
					<Frame>
						{header}
						{loadError ? <ErrorMessage error={loadError} /> : <Loading />}
					</Frame>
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
