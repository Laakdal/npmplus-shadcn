import type { ReactNode } from "react";
import { HasPermission } from "src/components/HasPermission";
import { Button } from "src/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "src/components/ui/empty";
import { T } from "src/locale";
import { MANAGE, type Section } from "src/modules/Permissions";

interface Props {
	/** Locale keys for one entry and for several, for example `proxy-host` and `proxy-hosts` */
	object: string;
	objects: string;
	section: Section;
	onAdd?: () => void;
	/** Shown instead of the Add button, such as a menu of ways to add */
	action?: ReactNode;
}
export function EmptyState({ object, objects, section, onAdd, action }: Props) {
	return (
		<Empty>
			<EmptyHeader>
				<EmptyTitle>
					<T id="object.empty" tData={{ objects }} />
				</EmptyTitle>
				<HasPermission section={section} permission={MANAGE} hideError>
					<EmptyDescription>
						<T id="empty-subtitle" />
					</EmptyDescription>
				</HasPermission>
			</EmptyHeader>
			<HasPermission section={section} permission={MANAGE} hideError>
				<EmptyContent>
					{action ?? (
						<Button onClick={onAdd}>
							<T id="object.add" tData={{ object }} />
						</Button>
					)}
				</EmptyContent>
			</HasPermission>
		</Empty>
	);
}
