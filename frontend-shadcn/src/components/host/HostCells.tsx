import type { ColumnDef } from "@tanstack/react-table";
import { cn } from "cn";
import type { Certificate } from "src/api/backend";
import { StatusDot } from "src/components/StatusDot";
import { useLocaleState } from "src/context";
import { formatDateTime, T } from "src/locale";
import { domainParts } from "src/modules/DomainParts";

interface Host {
	domainNames: string[];
	createdOn: string;
	certificate?: Certificate;
}

export const linkClass = "hover:underline underline-offset-4";

export const certificateLabel = ({ certificate }: Pick<Host, "certificate">) => {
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

export function Created({ host }: { host: Pick<Host, "createdOn"> }) {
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

interface Listed {
	enabled: boolean;
	meta: Record<string, any>;
}

export function domainsColumn<R extends Host>(): ColumnDef<R, any> {
	return {
		id: "domainNames",
		accessorFn: (host) => host.domainNames.join(", "),
		enableHiding: false,
		meta: { label: "column.source" },
		cell: ({ row }) => <Domains host={row.original} />,
	};
}

export function certificateColumn<R extends Pick<Host, "certificate">>(): ColumnDef<R, any> {
	return {
		id: "certificate",
		accessorFn: (host) => host.certificate?.provider ?? "http-only",
		meta: { label: "column.ssl" },
		cell: ({ row }) => <T id={certificateLabel(row.original)} />,
	};
}

export function statusColumn<R extends Listed>(): ColumnDef<R, any> {
	return {
		id: "enabled",
		accessorFn: (host) => (!host.enabled ? "3disabled" : host.meta.nginxOnline ? "2online" : "1offline"),
		meta: { label: "column.status" },
		cell: ({ row: { original: host } }) => (
			<StatusDot enabled={host.enabled} online={host.meta.nginxOnline} error={host.meta.nginxErr} />
		),
	};
}

export function createdColumn<R extends Pick<Host, "createdOn">>(): ColumnDef<R, any> {
	return {
		accessorKey: "createdOn",
		meta: { label: "column.created" },
		cell: ({ row }) => <Created host={row.original} />,
	};
}
