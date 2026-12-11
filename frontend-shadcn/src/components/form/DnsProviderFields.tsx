import { setIn, useFormikContext } from "formik";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { useDnsProviders } from "src/hooks";
import { intl, T } from "src/locale";
import { CodeField } from "./CodeField";
import { SearchSelect } from "./SearchSelect";
import { TextField } from "./TextField";

const validateSeconds = (value?: number | string) =>
	value === "" || value == null || (/^[0-9]+$/.test(`${value}`) && +value <= 7200)
		? undefined
		: intl.formatMessage({ id: "error.whole-number" }, { min: 0, max: 7200 });

// Like the original's number box: letters can't be typed, and anything else that isn't a whole number stays as typed so it is refused.
const toSeconds = (text: string) => {
	const typed = text.replace(/[^0-9.-]/g, "");
	return /^[0-9]+$/.test(typed) ? Number(typed) : typed;
};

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
						onValueChange={(text) => setFieldValue("meta.propagationSeconds", toSeconds(text))}
					/>
				</>
			)}
		</div>
	);
}
