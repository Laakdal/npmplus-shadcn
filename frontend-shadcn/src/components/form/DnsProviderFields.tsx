import { setIn, useFormikContext } from "formik";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { useDnsProviders } from "src/hooks";
import { intl, T } from "src/locale";
import { validateNumber } from "src/modules/Validations";
import { CodeField } from "./CodeField";
import { SearchSelect } from "./SearchSelect";
import { TextField } from "./TextField";

const validateSeconds = (value?: number | "") => (value ? validateNumber(-1, 7200)(`${value}`) : undefined);

export function DnsProviderFields() {
	const { data: providers = [] } = useDnsProviders();
	const { values, setValues, setFieldValue } = useFormikContext<any>();

	const changeProvider = (id: string) => {
		const credentials = providers.find((provider) => provider.id === id)?.credentials;
		setValues((latest: any) =>
			setIn(setIn(latest, "meta.dnsProvider", id), "meta.dnsProviderCredentials", credentials),
		);
	};

	return (
		<div className="space-y-5 py-3">
			<Alert role="note">
				<AlertDescription>
					<T id="certificates.dns.warning" />
				</AlertDescription>
			</Alert>
			<SearchSelect<string>
				name="meta.dnsProvider"
				label={<T id="certificates.dns.provider" />}
				placeholder={intl.formatMessage({ id: "certificates.dns.provider.placeholder" })}
				options={providers.map(({ id, name }) => ({ value: id, label: name }))}
				onValueChange={changeProvider}
			/>
			{values.meta.dnsProvider && (
				<>
					<CodeField
						name="meta.dnsProviderCredentials"
						label={<T id="certificates.dns.credentials" />}
						language="bash"
						placeholder=""
						minHeight={130}
						description={
							<>
								<T id="certificates.dns.credentials-note" />
								<br />
								<span className="text-destructive">
									<T id="certificates.dns.credentials-warning" />
								</span>
							</>
						}
					/>
					<TextField
						name="meta.propagationSeconds"
						label={<T id="certificates.dns.propagation-seconds" />}
						description={<T id="certificates.dns.propagation-seconds-note" />}
						inputMode="numeric"
						validate={validateSeconds}
						onValueChange={(text) => {
							const seconds = Number.parseInt(text, 10);
							setFieldValue("meta.propagationSeconds", Number.isNaN(seconds) ? "" : Math.abs(seconds));
						}}
					/>
				</>
			)}
		</div>
	);
}
