import { Link } from "react-router-dom";
import { buttonVariants } from "src/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "src/components/ui/empty";
import { T } from "src/locale";

export default function NotFound() {
	return (
		<Empty>
			<EmptyHeader>
				<EmptyTitle>
					<h1>
						<T id="notfound.title" />
					</h1>
				</EmptyTitle>
				<EmptyDescription>
					<T id="notfound.content" />
				</EmptyDescription>
			</EmptyHeader>
			<EmptyContent>
				<Link to="/" className={buttonVariants()}>
					<T id="notfound.action" />
				</Link>
			</EmptyContent>
		</Empty>
	);
}
