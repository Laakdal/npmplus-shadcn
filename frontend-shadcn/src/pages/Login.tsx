import { Form, Formik, Field as FormikField } from "formik";
import { useEffect, useRef, useState } from "react";
import { LanguageMenu } from "src/components/layout/LanguageMenu";
import { ThemeButton } from "src/components/layout/ThemeButton";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Button } from "src/components/ui/button";
import { Card, CardContent } from "src/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "src/components/ui/field";
import { Input } from "src/components/ui/input";
import { Spinner } from "src/components/ui/spinner";
import { useAuthState } from "src/context";
import { useHealth } from "src/hooks";
import { intl, T } from "src/locale";
import { validateEmail, validateString } from "src/modules/Validations";

interface TextFieldProps extends React.ComponentProps<typeof Input> {
	name: string;
	label: string;
	validate: (value: string) => string | undefined;
}
function TextField({ name, label, validate, ...props }: TextFieldProps) {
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

function FormAlert({ message }: { message: string }) {
	if (message === "") return null;
	return (
		<Alert variant="destructive">
			<AlertDescription>
				<T id={message} />
			</AlertDescription>
		</Alert>
	);
}

function TwoFactorForm() {
	const codeRef = useRef<HTMLInputElement>(null);
	const [formErr, setFormErr] = useState("");
	const { verifyTwoFactor, cancelTwoFactor } = useAuthState();

	const onSubmit = async (values: { code: string }) => {
		setFormErr("");
		try {
			await verifyTwoFactor(values.code);
		} catch (err) {
			if (err instanceof Error) {
				setFormErr(err.message);
			}
		}
	};

	useEffect(() => {
		codeRef.current?.focus();
	}, []);

	return (
		<>
			<div className="space-y-1 text-center">
				<h1 className="text-lg font-semibold">
					<T id="login.2fa-title" />
				</h1>
				<p className="text-muted-foreground">
					<T id="login.2fa-description" />
				</p>
			</div>
			<FormAlert message={formErr} />
			<Formik initialValues={{ code: "" }} onSubmit={onSubmit}>
				{({ isSubmitting }) => (
					<Form>
						<FieldGroup>
							<TextField
								name="code"
								label="login.2fa-code"
								validate={validateString(6, 8)}
								ref={codeRef}
								type="text"
								autoComplete="one-time-code"
								maxLength={8}
								placeholder={intl.formatMessage({ id: "login.2fa-code-placeholder" })}
							/>
							<div className="grid grid-cols-2 gap-2">
								<Button
									type="button"
									variant="outline"
									onClick={cancelTwoFactor}
									disabled={isSubmitting}
								>
									<T id="cancel" />
								</Button>
								<Button type="submit" disabled={isSubmitting}>
									{isSubmitting && <Spinner />}
									<T id="login.2fa-verify" />
								</Button>
							</div>
						</FieldGroup>
					</Form>
				)}
			</Formik>
		</>
	);
}

function LoginForm() {
	const emailRef = useRef<HTMLInputElement>(null);
	const [formErr, setFormErr] = useState("");
	const { login } = useAuthState();
	const health = useHealth();

	const redirectToOIDC = () => {
		window.location.href = "/api/oidc";
	};

	const onSubmit = async (values: { email: string; password: string }) => {
		setFormErr("");
		try {
			await login(values.email, values.password);
		} catch (err) {
			if (err instanceof Error) {
				setFormErr(err.message);
			}
		}
	};

	useEffect(() => {
		if (health.data?.password === false) {
			const getCookie = (name: string): string | undefined => {
				const value = `; ${document.cookie}`;
				const parts = value.split(`; ${name}=`);
				if (parts.length === 2) return parts.pop()?.split(";").shift();
				return undefined;
			};

			if (getCookie("__Host-npmplus_oidc_no_redirect") !== "true") {
				redirectToOIDC();
			}
		} else {
			emailRef.current?.focus();
		}
		window.cookieStore.delete("__Host-npmplus_oidc_no_redirect");
	});

	return (
		<>
			<h1 className="text-center text-lg font-semibold">
				<T id="login.title" />
			</h1>
			<FormAlert message={formErr} />
			{health.data?.password && (
				<Formik initialValues={{ email: "", password: "" }} onSubmit={onSubmit}>
					{({ isSubmitting }) => (
						<Form>
							<FieldGroup>
								<TextField
									name="email"
									label="email-address"
									validate={validateEmail()}
									ref={emailRef}
									type="email"
									autoComplete="username"
								/>
								<TextField
									name="password"
									label="password"
									validate={validateString(8, 255)}
									type="password"
									autoComplete="current-password"
									maxLength={255}
								/>
								<Button type="submit" disabled={isSubmitting}>
									{isSubmitting && <Spinner />}
									<T id="sign-in" />
								</Button>
							</FieldGroup>
						</Form>
					)}
				</Formik>
			)}
			{health.data?.password && health.data?.oidc && (
				<div className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
					<T id="or" />
				</div>
			)}
			{health.data?.oidc && (
				<Button
					type="button"
					variant={health.data.password ? "outline" : "default"}
					className="w-full"
					onClick={redirectToOIDC}
				>
					<T id="sign-in-with-oidc" />
				</Button>
			)}
		</>
	);
}

export default function Login() {
	const { twoFactorChallenge } = useAuthState();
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
				<CardContent className="space-y-5">
					{twoFactorChallenge ? <TwoFactorForm /> : <LoginForm />}
				</CardContent>
			</Card>
			<p className="text-xs text-muted-foreground">{health.data?.version}</p>
		</main>
	);
}
