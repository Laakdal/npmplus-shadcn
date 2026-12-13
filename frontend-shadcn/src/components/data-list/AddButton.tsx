import { IconPlus } from "@tabler/icons-react";
import type { ListRow, ObjectType } from "src/components/data-list/objectType";
import { HasPermission } from "src/components/HasPermission";
import { Button } from "src/components/ui/button";
import { T } from "src/locale";
import { MANAGE } from "src/modules/Permissions";

interface Props<R extends ListRow> {
	type: ObjectType<R>;
	onClick: () => void;
}
export function AddButton<R extends ListRow>({ type, onClick }: Props<R>) {
	return (
		<HasPermission section={type.section} permission={MANAGE} hideError>
			<Button onClick={onClick}>
				<IconPlus data-icon="inline-start" />
				<T id="object.add" tData={{ object: type.object }} />
			</Button>
		</HasPermission>
	);
}
