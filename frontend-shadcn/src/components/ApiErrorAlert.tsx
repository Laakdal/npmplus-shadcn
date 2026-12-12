import { Alert, AlertDescription } from "src/components/ui/alert";
import { T } from "src/locale";

interface ApiError {
	message: string;
	payload?: { debug?: { stack?: string[] } };
}

export function ApiErrorAlert({ error, className }: { error: ApiError; className?: string }) {
	const stack = error.payload?.debug?.stack;
	return (
		<Alert variant="destructive" className={className}>
			<AlertDescription className="wrap-anywhere">
				<T id={error.message} />
				{stack && <pre className="mt-2 text-xs whitespace-pre-wrap">{stack.join("\n")}</pre>}
			</AlertDescription>
		</Alert>
	);
}
