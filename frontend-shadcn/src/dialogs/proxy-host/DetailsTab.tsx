import { useFormikContext } from "formik";
import { AccessField } from "src/components/form/AccessField";
import { CodeField } from "src/components/form/CodeField";
import { DomainNamesField } from "src/components/form/DomainNamesField";
import { T } from "src/locale";
import { DestinationFields } from "./DestinationFields";
import { MoreOptions } from "./MoreOptions";
import { type ProxyHostValues, usesMoreOptions } from "./values";

export function DetailsTab() {
	const { initialValues } = useFormikContext<ProxyHostValues>();
	return (
		<div className="space-y-5">
			<DomainNamesField name="domainNames" label={<T id="domain-names" />} allowWildcards />
			<DestinationFields hostPlaceholder="example.com" />
			<AccessField
				name="npmplusAccessListIds"
				typeName="npmplusAccessListType"
				label={<T id="column.access" />}
			/>
			<MoreOptions startsOpen={usesMoreOptions(initialValues)}>
				<CodeField name="npmplusLocationConfig" label={<T id="host.location-config" />} collapsible />
			</MoreOptions>
		</div>
	);
}
