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
	isFiltered?: boolean;
	onAdd?: () => void;
}
export function EmptyState({ object, objects, section, isFiltered, onAdd }: Props) {
	if (isFiltered) {
		return (
			<Empty>
				<EmptyTitle>
					<T id="empty-search" />
				</EmptyTitle>
			</Empty>
		);
	}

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
					<Button onClick={onAdd}>
						<T id="object.add" tData={{ object }} />
					</Button>
				</EmptyContent>
			</HasPermission>
		</Empty>
	);
}
