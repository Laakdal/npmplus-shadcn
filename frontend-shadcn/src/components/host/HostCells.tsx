import { cn } from "cn";
import type { Certificate } from "src/api/backend";
import { useLocaleState } from "src/context";
import { formatDateTime } from "src/locale";
import { domainParts } from "src/modules/DomainParts";

/** What every host list shows: proxy, redirection and 404 hosts. */
interface Host {
	domainNames: string[];
	createdOn: string;
	certificate?: Certificate;
}

export const linkClass = "hover:underline underline-offset-4";

export const certificateLabel = ({ certificate }: Host) => {
	if (!certificate) return "no-tls";
	const labels: Record<string, string> = { letsencrypt: "lets-encrypt", other: "certificates.custom" };
	return labels[certificate.provider] ?? certificate.provider;
};

function DomainName({ domain }: { domain: string }) {
	const [subdomain, mainDomain] = domainParts(domain);
	return (
		<>
			<span>{subdomain}</span>
			{mainDomain && <span className="text-muted-foreground">{mainDomain}</span>}
		</>
	);
}

export function Domains({ host }: { host: Host }) {
	return (
		<div className="flex flex-wrap gap-x-3 whitespace-normal">
			{host.domainNames.map((domain) =>
				domain.includes("*") ? (
					<span key={domain} className="break-all">
						<DomainName domain={domain} />
					</span>
				) : (
					<a
						key={domain}
						href={`http://${domain}`}
						target="_blank"
						rel="noopener"
						className={cn(linkClass, "break-all")}
					>
						<DomainName domain={domain} />
					</a>
				),
			)}
		</div>
	);
}

export function Created({ host }: { host: Host }) {
	const { locale } = useLocaleState();
	return (
		<span className="whitespace-normal text-muted-foreground xl:whitespace-nowrap">
			{formatDateTime(host.createdOn, locale)}
		</span>
	);
}

export function NginxError({ error }: { error: string }) {
	const [first, ...rest] = error.trim().split("\n");
	return (
		<details className="group font-mono text-xs text-destructive">
			<summary className="cursor-pointer list-none truncate rounded-sm outline-none group-open:wrap-anywhere group-open:whitespace-normal focus-visible:ring-3 focus-visible:ring-ring/50">
				{first}
			</summary>
			<p className="wrap-anywhere whitespace-pre-wrap">{rest.join("\n")}</p>
		</details>
	);
}
