import type { ReactNode } from "react";
import { Loading } from "src/components/Loading";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { T } from "src/locale";

interface Props {
	isLoading: boolean;
	error: Error | null;
	children: ReactNode;
}
export function Loaded({ isLoading, error, children }: Props) {
	if (error) {
		return (
			<Alert variant="destructive">
				<AlertDescription>
					<T id={error.message} />
				</AlertDescription>
			</Alert>
		);
	}
	if (isLoading) return <Loading />;
	return children;
}
