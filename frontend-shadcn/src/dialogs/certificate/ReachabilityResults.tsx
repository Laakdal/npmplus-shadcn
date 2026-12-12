import { T } from "src/locale";

export type Reachability = { domain: string; status: string }[];

const messages: Record<string, string> = {
	ok: "certificates.http.reachability-ok",
	"no-host": "certificates.http.reachability-not-resolved",
	failed: "certificates.http.reachability-failed-to-check",
	"404": "certificates.http.reachability-404",
	"wrong-data": "certificates.http.reachability-wrong-data",
};

export function ReachabilityResults({ results }: { results: Reachability }) {
	return (
		<section className="space-y-2">
			<h3 className="text-sm font-medium">
				<T id="certificates.http.test-results" />
			</h3>
			<ul className="space-y-1 text-sm">
				{results.map(({ domain, status }) => (
					<li key={domain} className="wrap-anywhere">
						<span className="font-medium">{domain}:</span>{" "}
						<span
							className={status === "ok" ? "text-green-600 dark:text-green-500" : "text-muted-foreground"}
						>
							{messages[status] ? (
								<T id={messages[status]} />
							) : (
								<T id="certificates.http.reachability-other" data={{ code: status.substring(6) }} />
							)}
						</span>
					</li>
				))}
			</ul>
		</section>
	);
}
