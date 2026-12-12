import { useQueryClient } from "@tanstack/react-query";
import { Form, Formik } from "formik";
import { useState } from "react";
import { createUser } from "src/api/backend";
import { AuthPage, FormAlert, TextField } from "src/components/AuthPage";
import { Button } from "src/components/ui/button";
import { FieldGroup } from "src/components/ui/field";
import { Spinner } from "src/components/ui/spinner";
import { useAuthState } from "src/context";
import { T } from "src/locale";
import { validateEmail, validateString } from "src/modules/Validations";

interface Values {
	name: string;
	email: string;
	password: string;
}

/** The first-run page, shown while NPMplus has no users: it creates the admin account and signs in. */
export default function Setup() {
	const queryClient = useQueryClient();
	const { login } = useAuthState();
	const [formErr, setFormErr] = useState("");

	const onSubmit = async ({ password, ...values }: Values) => {
		setFormErr("");
		try {
			const user = await createUser({
				...values,
				// As in the original, the nickname is the first word of the name.
				nickname: values.name.split(" ")[0],
				auth: { type: "password", secret: password },
			});
			if (!user?.id) {
				setFormErr("cannot_create_user");
				return;
			}
			await login(user.email, password);
			await queryClient.refetchQueries({ queryKey: ["health"] });
		} catch (err) {
			if (err instanceof Error) setFormErr(err.message);
		}
	};

	return (
		<AuthPage>
			<div className="space-y-1 text-center">
				<h1 className="text-lg font-semibold">
					<T id="setup.title" />
				</h1>
				<p className="text-sm text-muted-foreground">
					<T id="setup.preamble" />
				</p>
			</div>
			<FormAlert message={formErr} />
			<Formik initialValues={{ name: "", email: "", password: "" }} onSubmit={onSubmit}>
				{({ isSubmitting }) => (
					<Form noValidate>
						<FieldGroup>
							<TextField
								name="name"
								label="user.full-name"
								validate={validateString(1, 50)}
								autoComplete="name"
							/>
							<TextField
								name="email"
								label="email-address"
								validate={validateEmail()}
								type="email"
								autoComplete="username"
							/>
							<TextField
								name="password"
								label="user.new-password"
								validate={validateString(8, 100)}
								type="password"
								autoComplete="new-password"
							/>
							<Button type="submit" disabled={isSubmitting}>
								{isSubmitting && <Spinner />}
								<T id="save" />
							</Button>
						</FieldGroup>
					</Form>
				)}
			</Formik>
		</AuthPage>
	);
}
