import { AccessField } from "src/components/form/AccessField";
import { DomainNamesField } from "src/components/form/DomainNamesField";
import { TextField } from "src/components/form/TextField";
import { useDirectorySuggestions, useProxyHosts } from "src/hooks";
import { intl, T } from "src/locale";
import { DestinationFields } from "./DestinationFields";

export function DetailsTab() {
	const { data: hosts } = useProxyHosts();
	return (
		<div className="space-y-5">
			<DomainNamesField name="domainNames" label={<T id="domain-names" />} allowWildcards />
			<DestinationFields hostPlaceholder="example.com" />
			<AccessField
				name="npmplusAccessListIds"
				typeName="npmplusAccessListType"
				label={<T id="column.access" />}
			/>
			<TextField
				name="meta.directory"
				label={<T id="proxy-host.directory" />}
				placeholder={intl.formatMessage({ id: "proxy-host.directory.placeholder" })}
				suggestions={useDirectorySuggestions(hosts)}
			/>
		</div>
	);
}
