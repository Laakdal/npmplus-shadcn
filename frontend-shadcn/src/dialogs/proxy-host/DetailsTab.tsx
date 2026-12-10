import { IconChevronRight } from "@tabler/icons-react";
import { useFormikContext } from "formik";
import { useState } from "react";
import { AccessField } from "src/components/form/AccessField";
import { CodeField } from "src/components/form/CodeField";
import { DomainNamesField } from "src/components/form/DomainNamesField";
import { Button } from "src/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "src/components/ui/collapsible";
import { T } from "src/locale";
import { DestinationFields } from "./DestinationFields";
import { OptionFields } from "./OptionFields";
import { type ProxyHostValues, usesMoreOptions } from "./values";

export function DetailsTab() {
	const { initialValues, errors } = useFormikContext<ProxyHostValues>();
	const [isOpen, setIsOpen] = useState(() => usesMoreOptions(initialValues));

	return (
		<div className="space-y-5">
			<DomainNamesField name="domainNames" label={<T id="domain-names" />} allowWildcards />
			<DestinationFields hostPlaceholder="example.com" />
			<AccessField
				name="npmplusAccessListIds"
				typeName="npmplusAccessListType"
				label={<T id="column.access" />}
			/>
			{/* An error inside keeps it open, and closed fields stay mounted so that they are still checked. */}
			<Collapsible open={isOpen || Boolean(errors.npmplusAuthRequestUpstream)} onOpenChange={setIsOpen}>
				<CollapsibleTrigger render={<Button variant="ghost" className="group -ml-2.5" />}>
					<IconChevronRight className="transition-transform group-aria-expanded:rotate-90" />
					<T id="more-options" />
				</CollapsibleTrigger>
				<CollapsibleContent keepMounted>
					<div className="space-y-5 pt-2">
						<OptionFields />
						<CodeField name="npmplusLocationConfig" label={<T id="host.location-config" />} />
					</div>
				</CollapsibleContent>
			</Collapsible>
		</div>
	);
}
