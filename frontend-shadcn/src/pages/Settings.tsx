import { Form, Formik, type FormikHelpers } from "formik";
import { useId } from "react";
import { CodeField } from "src/components/form/CodeField";
import { TextField } from "src/components/form/TextField";
import { useControl } from "src/components/form/useControl";
import { HasPermission } from "src/components/HasPermission";
import { Loading } from "src/components/Loading";
import { PageHeader } from "src/components/layout/PageHeader";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Button } from "src/components/ui/button";
import { Field, FieldLabel } from "src/components/ui/field";
import { RadioGroup, RadioGroupItem } from "src/components/ui/radio-group";
import { Spinner } from "src/components/ui/spinner";
import { useSetSetting, useSetting } from "src/hooks";
import { showObjectSuccess } from "src/lib/notify";
import { intl, T } from "src/locale";
import { ADMIN, VIEW } from "src/modules/Permissions";
import { validateString } from "src/modules/Validations";
import {
	DEFAULT_SITE,
	type DefaultSiteChoice,
	type DefaultSiteValues,
	defaultSiteChoices,
	toFormValues,
	toPayload,
} from "./settings/defaultSite";

function DefaultSiteChoices({ labelId }: { labelId: string }) {
	const { value, setValue } = useControl<DefaultSiteChoice>("value");
	return (
		<RadioGroup
			aria-labelledby={labelId}
			value={value}
			onValueChange={(next) => setValue(next as DefaultSiteChoice)}
		>
			{defaultSiteChoices.map((choice) => (
				<FieldLabel key={choice} htmlFor={`${labelId}-${choice}`} className="border-field-edge bg-field">
					<Field orientation="horizontal" className="min-h-10 items-center gap-3 px-3 py-2">
						<RadioGroupItem id={`${labelId}-${choice}`} value={choice} />
						<span className="text-sm font-normal">
							<T id={`settings.default-site.${choice}`} />
						</span>
					</Field>
				</FieldLabel>
			))}
		</RadioGroup>
	);
}

function DefaultSiteForm() {
	const labelId = useId();
	const { data, isLoading, error } = useSetting(DEFAULT_SITE);
	const { mutateAsync: setSetting } = useSetSetting();

	if (isLoading) {
		return <Loading />;
	}

	if (error) {
		return (
			<Alert variant="destructive">
				<AlertDescription>
					<T id={error.message} />
				</AlertDescription>
			</Alert>
		);
	}

	const onSubmit = async (values: DefaultSiteValues, { setStatus, resetForm }: FormikHelpers<DefaultSiteValues>) => {
		setStatus(undefined);
		try {
			await setSetting(toPayload(values));
			resetForm({ values });
			showObjectSuccess("setting", "saved");
		} catch (err) {
			setStatus({ error: err });
		}
	};

	return (
		<Formik initialValues={toFormValues(data)} onSubmit={onSubmit}>
			{({ values, status, isSubmitting }) => (
				<Form noValidate className="overflow-hidden rounded-lg border bg-card">
					<div className="space-y-1 border-b px-4.5 py-4">
						<h2 className="text-base font-semibold">
							<T id="settings.default-site" />
						</h2>
						<p id={labelId} className="text-sm text-muted-foreground">
							<T id="settings.default-site.description" />
						</p>
					</div>
					{status?.error && (
						<Alert variant="destructive" className="rounded-none border-x-0 border-t-0">
							<AlertDescription className="wrap-anywhere">
								<T id={status.error.message} />
							</AlertDescription>
						</Alert>
					)}
					<div className="space-y-5 px-4.5 py-4.5">
						<DefaultSiteChoices labelId={labelId} />
						{values.value === "redirect" && (
							<TextField
								name="redirect"
								label={<T id="settings.default-site.redirect" />}
								placeholder="https://"
								validate={validateString(1, 255)}
							/>
						)}
						{values.value === "html" && (
							<CodeField
								name="html"
								label={<T id="settings.default-site.html" />}
								language="php"
								placeholder={intl.formatMessage({ id: "settings.default-site.html.placeholder" })}
								minHeight={300}
								validate={validateString(1)}
							/>
						)}
					</div>
					<div className="flex justify-end border-t bg-fold px-4.5 py-3">
						<Button type="submit" disabled={isSubmitting}>
							{isSubmitting && <Spinner />}
							<T id="save-changes" />
						</Button>
					</div>
				</Form>
			)}
		</Formik>
	);
}

export default function Settings() {
	return (
		<>
			<PageHeader title={<T id="settings" />} description={<T id="settings.description" />} />
			<HasPermission section={ADMIN} permission={VIEW}>
				<DefaultSiteForm />
			</HasPermission>
		</>
	);
}
