import { Field as FormikField } from "formik";
import type { ReactNode } from "react";
import { LanguageMenu } from "src/components/layout/LanguageMenu";
import { ThemeButton } from "src/components/layout/ThemeButton";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Card, CardContent } from "src/components/ui/card";
import { Field, FieldError, FieldLabel } from "src/components/ui/field";
import { Input } from "src/components/ui/input";
import { useHealth } from "src/hooks";
import { T } from "src/locale";

interface TextFieldProps extends React.ComponentProps<typeof Input> {
	name: string;
	label: string;
	validate: (value: string) => string | undefined;
}
export function TextField({ name, label, validate, ...props }: TextFieldProps) {
	return (
		<FormikField name={name} validate={validate}>
			{({ field, meta }: any) => {
				const error = meta.touched && meta.error;
				return (
					<Field data-invalid={!!error}>
						<FieldLabel htmlFor={name}>
							<T id={label} />
						</FieldLabel>
						<Input
							{...field}
							{...props}
							id={name}
							required
							aria-invalid={!!error}
							aria-describedby={error ? `${name}-error` : undefined}
						/>
						{error && <FieldError id={`${name}-error`}>{error}</FieldError>}
					</Field>
				);
			}}
		</FormikField>
	);
}

export function FormAlert({ message }: { message: string }) {
	if (message === "") return null;
	return (
		<Alert variant="destructive">
			<AlertDescription>
				<T id={message} />
			</AlertDescription>
		</Alert>
	);
}

/** The signed-out page, with a card for its form: sign-in and first-run setup. */
export function AuthPage({ children }: { children: ReactNode }) {
	const health = useHealth();
	return (
		<main className="relative flex min-h-svh flex-col items-center justify-center gap-6 p-4">
			<div className="absolute top-4 right-4 flex gap-1">
				<LanguageMenu />
				<ThemeButton />
			</div>
			<div className="flex items-center gap-2 text-xl font-semibold">
				<img src="/images/logo-no-text.svg" alt="" className="size-8" />
				NPMplus
			</div>
			<Card className="w-full max-w-sm">
				<CardContent className="space-y-5">{children}</CardContent>
			</Card>
			<p className="text-xs text-muted-foreground">{health.data?.version}</p>
		</main>
	);
}
