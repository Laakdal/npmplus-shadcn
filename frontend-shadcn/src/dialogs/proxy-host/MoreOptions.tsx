import { IconChevronRight } from "@tabler/icons-react";
import { getIn, useFormikContext } from "formik";
import { type ReactNode, useState } from "react";
import { Button } from "src/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "src/components/ui/collapsible";
import { T } from "src/locale";
import { OptionFields } from "./OptionFields";

interface Props {
	/** Formik path of a custom location, or empty for the host itself. */
	path?: string;
	startsOpen: boolean;
	children: ReactNode;
}
export function MoreOptions({ path, startsOpen, children }: Props) {
	const { errors } = useFormikContext();
	const [isOpen, setIsOpen] = useState(startsOpen);
	const hasError = Boolean(getIn(errors, `${path ? `${path}.` : ""}npmplusAuthRequestUpstream`));

	// An error inside keeps it open, and closed fields stay mounted so that they are still checked.
	return (
		<Collapsible open={isOpen || hasError} onOpenChange={setIsOpen}>
			<CollapsibleTrigger render={<Button variant="ghost" className="group -ml-2.5" />}>
				<IconChevronRight className="transition-transform group-aria-expanded:rotate-90" />
				<T id="more-options" />
			</CollapsibleTrigger>
			<CollapsibleContent keepMounted>
				<div className="space-y-5 pt-2">
					<OptionFields path={path} />
					{children}
				</div>
			</CollapsibleContent>
		</Collapsible>
	);
}
