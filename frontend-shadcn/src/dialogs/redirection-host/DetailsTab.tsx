import { DomainNamesField } from "src/components/form/DomainNamesField";
import { OptionSelect } from "src/components/form/OptionSelect";
import { SelectField } from "src/components/form/SelectField";
import { SwitchField } from "src/components/form/SwitchField";
import { TextField } from "src/components/form/TextField";
import { useControl } from "src/components/form/useControl";
import { Field, FieldLabel } from "src/components/ui/field";
import { useDirectorySuggestions, useRedirectionHosts } from "src/hooks";
import { intl, T } from "src/locale";
import { validateString } from "src/modules/Validations";

const KEEP = "$scheme";

const httpCodes = ["300", "301", "302", "303", "307", "308"];

/** A new host starts at "auto", shown as keep. As in the Reference, it stays "auto" until another scheme is picked. */
function SchemeField() {
	const { id, value, setValue } = useControl<string>("forwardScheme");
	return (
		<Field>
			<FieldLabel htmlFor={id}>
				<T id="host.forward-scheme" />
			</FieldLabel>
			<OptionSelect
				id={id}
				options={[
					{ value: KEEP, label: intl.formatMessage({ id: "redirection-host.keep-scheme" }) },
					{ value: "http", label: "http" },
					{ value: "https", label: "https" },
				]}
				value={value === "auto" ? KEEP : value}
				onValueChange={(next) => !(next === KEEP && value === "auto") && setValue(next)}
			/>
		</Field>
	);
}

export function DetailsTab() {
	const { data: hosts } = useRedirectionHosts();
	return (
		<div className="space-y-5">
			<DomainNamesField name="domainNames" label={<T id="domain-names" />} allowWildcards />
			<div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
				<SchemeField />
				<TextField
					name="forwardDomainName"
					label={<T id="redirection-host.forward-domain" />}
					placeholder="example.com"
					validate={validateString(1, 255)}
				/>
			</div>
			<SelectField
				name="forwardHttpCode"
				label={<T id="redirection-host.forward-http-code" />}
				options={httpCodes.map((code) => ({
					value: code,
					label: intl.formatMessage({ id: `redirection-hosts.http-code.${code}` }),
				}))}
			/>
			<SwitchField name="preservePath" label={<T id="host.flags.preserve-path" />} />
			<TextField
				name="meta.directory"
				label={<T id="redirection-host.directory" />}
				placeholder={intl.formatMessage({ id: "proxy-host.directory.placeholder" })}
				suggestions={useDirectorySuggestions(hosts)}
			/>
		</div>
	);
}
