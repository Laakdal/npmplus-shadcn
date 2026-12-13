import { IconHelp } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { HasPermission } from "src/components/HasPermission";
import { PageHeader } from "src/components/layout/PageHeader";
import { Button } from "src/components/ui/button";
import { showHelpDialog } from "src/dialogs/HelpDialog";
import { T } from "src/locale";
import { type Section, VIEW } from "src/modules/Permissions";

interface Props {
	title: string;
	section: Section;
	help?: string;
	children: ReactNode;
}
export function ListPage({ title, section, help, children }: Props) {
	return (
		<>
			<PageHeader
				title={<T id={title} />}
				description={<T id={`${title}.description`} />}
				actions={
					help && (
						<Button variant="outline" onClick={() => showHelpDialog(help)}>
							<IconHelp data-icon="inline-start" />
							<T id="help" />
						</Button>
					)
				}
			/>
			<HasPermission section={section} permission={VIEW}>
				{children}
			</HasPermission>
		</>
	);
}
