import { T } from "src/locale";

export function Unhealthy() {
	return (
		<main className="flex min-h-svh flex-col items-center justify-center gap-2 p-6 text-center">
			<img src="/images/unhealthy.svg" alt="" className="mb-4 h-40" />
			<h1 className="text-lg font-semibold">
				<T id="api-unhealthy.title" />
			</h1>
			<p className="text-muted-foreground">
				<T id="api-unhealthy.description" />
			</p>
		</main>
	);
}
