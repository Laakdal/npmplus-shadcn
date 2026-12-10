import { PageHeader } from "src/components/layout/PageHeader";
import { T } from "src/locale";

/** Stands in for pages that later stages build. */
export default function NotBuilt({ title }: { title: string }) {
	return (
		<>
			<PageHeader title={<T id={title} />} />
			<p className="text-muted-foreground">
				<T id="page-not-built" />
			</p>
		</>
	);
}
