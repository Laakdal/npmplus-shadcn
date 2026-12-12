import { DomainNamesField } from "src/components/form/DomainNamesField";
import { TextField } from "src/components/form/TextField";
import { useDeadHosts, useDirectorySuggestions } from "src/hooks";
import { intl, T } from "src/locale";

export function DetailsFields() {
	const { data: hosts } = useDeadHosts();
	return (
		<div className="space-y-5">
			<DomainNamesField name="domainNames" label={<T id="domain-names" />} allowWildcards />
			<TextField
				name="meta.directory"
				label={<T id="dead-host.directory" />}
				placeholder={intl.formatMessage({ id: "proxy-host.directory.placeholder" })}
				suggestions={useDirectorySuggestions(hosts)}
			/>
		</div>
	);
}
