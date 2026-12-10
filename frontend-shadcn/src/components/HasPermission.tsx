import type { ReactNode } from "react";
import { Loading } from "src/components/Loading";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { useUser } from "src/hooks";
import { T } from "src/locale";
import { hasPermission, type Permission, type Section } from "src/modules/Permissions";

interface Props {
	section?: Section;
	permission: Permission;
	hideError?: boolean;
	children?: ReactNode;
}
export function HasPermission({ section, permission, children, hideError = false }: Props) {
	const { data, isLoading } = useUser("me");

	if (!section) {
		return <>{children}</>;
	}

	if (isLoading) {
		return hideError ? null : <Loading />;
	}

	if (hasPermission(section, permission, data?.permissions, data?.roles)) {
		return <>{children}</>;
	}

	return hideError ? null : (
		<Alert variant="destructive">
			<AlertDescription>
				<T id="no-permission-error" />
			</AlertDescription>
		</Alert>
	);
}
