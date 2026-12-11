import { IconChevronRight } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Button } from "src/components/ui/button";
import { CollapsibleTrigger } from "src/components/ui/collapsible";

export function DisclosureTrigger({ id, children }: { id?: string; children: ReactNode }) {
	return (
		<CollapsibleTrigger id={id} render={<Button variant="ghost" className="group -ml-2.5" />}>
			<IconChevronRight data-icon="inline-start" className="transition-transform group-aria-expanded:rotate-90" />
			{children}
		</CollapsibleTrigger>
	);
}
