import { IconChevronDown, IconDownload, IconFlask, IconHelp, IconPlus, IconRefresh } from "@tabler/icons-react";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { cn } from "cn";
import { isPast } from "date-fns";
import { useMemo } from "react";
import { type Certificate, deleteCertificate, downloadCertificate } from "src/api/backend";
import { DataList } from "src/components/data-list/DataList";
import { RowActions } from "src/components/data-list/ObjectActions";
import type { ObjectType } from "src/components/data-list/objectType";
import { EmptyState } from "src/components/EmptyState";
import { HasPermission } from "src/components/HasPermission";
import { Created, Domains } from "src/components/host/HostCells";
import { Loading } from "src/components/Loading";
import { PageHeader } from "src/components/layout/PageHeader";
import { Alert, AlertDescription } from "src/components/ui/alert";
import { Button } from "src/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "src/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "src/components/ui/tooltip";
import { useLocaleState } from "src/context";
import { showCustomCertificateDialog } from "src/dialogs/certificate/CustomCertificateDialog";
import { showLetsEncryptDialog } from "src/dialogs/certificate/LetsEncryptDialog";
import { showReachabilityDialog } from "src/dialogs/certificate/ReachabilityDialog";
import { showRenewCertificateDialog } from "src/dialogs/certificate/RenewCertificateDialog";
import { showHelpDialog } from "src/dialogs/HelpDialog";
import { useCertificates, useUser } from "src/hooks";
import { errorText, showError } from "src/lib/notify";
import { formatDateTime, intl, parseDate, T } from "src/locale";
import { CERTIFICATES, hasPermission, MANAGE, VIEW } from "src/modules/Permissions";

const isLetsEncrypt = (cert: Certificate) => cert.provider === "letsencrypt";

const providerLabel = (cert: Certificate) => {
	if (isLetsEncrypt(cert)) {
		const name = intl.formatMessage({ id: "lets-encrypt" });
		return cert.meta?.dnsChallenge && cert.meta?.dnsProvider ? `${name} – ${cert.meta.dnsProvider}` : name;
	}
	if (cert.provider === "other") return intl.formatMessage({ id: "certificates.custom" });
	return cert.provider === "mtls" ? "mTLS" : cert.provider;
};

const download = async (cert: Certificate) => {
	try {
		await downloadCertificate(cert.id);
	} catch (err) {
		showError(intl.formatMessage({ id: errorText(err) }));
	}
};

interface Usage {
	label: string;
	names: string[];
}

/** What uses each certificate. An mTLS certificate is used by hosts that name it in their meta, as in the original. */
function usageOf(certificates: Certificate[]) {
	const all = certificates.flatMap((cert) => [
		...(cert.proxyHosts ?? []).map((host) => ({
			group: "proxy-hosts",
			meta: host.meta,
			name: host.domainNames.join(", "),
		})),
		...(cert.redirectionHosts ?? []).map((host) => ({
			group: "redirection-hosts",
			meta: host.meta,
			name: host.domainNames.join(", "),
		})),
		...(cert.deadHosts ?? []).map((host) => ({
			group: "dead-hosts",
			meta: host.meta,
			name: host.domainNames.join(", "),
		})),
		...(cert.streams ?? []).map((stream) => ({
			group: "streams",
			meta: stream.meta,
			name: `${stream.forwardingHost}:${stream.forwardingPort}`,
		})),
	]);
	const mtlsInUse = new Set(all.map(({ meta }) => Number(meta?.npmplusMtlsCertificateId)).filter((id) => id > 0));
	return (cert: Certificate): { inUse: boolean; usage: Usage[] } => {
		const users =
			cert.provider === "mtls"
				? all.filter(({ meta }) => Number(meta?.npmplusMtlsCertificateId) === cert.id)
				: [
						...(cert.proxyHosts ?? []).map((host) => ({
							group: "proxy-hosts",
							name: host.domainNames.join(", "),
						})),
						...(cert.redirectionHosts ?? []).map((host) => ({
							group: "redirection-hosts",
							name: host.domainNames.join(", "),
						})),
						...(cert.deadHosts ?? []).map((host) => ({
							group: "dead-hosts",
							name: host.domainNames.join(", "),
						})),
						...(cert.streams ?? []).map((stream) => ({
							group: "streams",
							name: `${stream.forwardingHost}:${stream.forwardingPort}`,
						})),
					];
		const usage = ["proxy-hosts", "redirection-hosts", "dead-hosts", "streams"]
			.map((label) => ({
				label,
				names: users
					.filter(({ group }) => group === label)
					.map(({ name }) => name)
					.sort(),
			}))
			.filter(({ names }) => names.length > 0);
		return { inUse: users.length > 0 || mtlsInUse.has(cert.id), usage };
	};
}

function InUse({ inUse, usage }: { inUse: boolean; usage: Usage[] }) {
	const count = usage.reduce((total, { names }) => total + names.length, 0);
	const label = (
		<>
			<span
				aria-hidden
				className={cn("size-2 shrink-0 rounded-full", inUse ? "bg-green-500" : "bg-neutral-500")}
			/>
			<span className={inUse ? "text-foreground" : "text-muted-foreground"}>
				<T id={inUse ? "certificate.in-use" : "certificate.not-in-use"} />
				{count > 0 && <span className="ml-1 text-muted-foreground">({count})</span>}
			</span>
		</>
	);
	if (count === 0) return <span className="inline-flex items-center gap-2">{label}</span>;
	return (
		<Tooltip>
			<TooltipTrigger className="inline-flex cursor-default items-center gap-2 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
				{label}
			</TooltipTrigger>
			<TooltipContent className="max-w-80 space-y-1 text-left">
				{usage.map(({ label, names }) => (
					<div key={label}>
						<p className="font-semibold">
							<T id={label} />
						</p>
						{names.map((name) => (
							<p key={name} className="wrap-anywhere">
								{name}
							</p>
						))}
					</div>
				))}
			</TooltipContent>
		</Tooltip>
	);
}

function Expires({ cert }: { cert: Certificate }) {
	const { locale } = useLocaleState();
	const date = parseDate(cert.expiresOn);
	return (
		<span className={date && isPast(date) ? "text-destructive" : "text-muted-foreground"}>
			{formatDateTime(cert.expiresOn, locale)}
		</span>
	);
}

function Name({ cert }: { cert: Certificate }) {
	return cert.domainNames.length > 0 ? (
		<Domains host={cert} />
	) : (
		<span className="wrap-anywhere">{cert.niceName}</span>
	);
}

const nameOf = (cert: Certificate) => cert.domainNames.join(", ") || cert.niceName;

function AddMenu() {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger render={<Button />}>
				<IconPlus data-icon="inline-start" />
				<T id="object.add" tData={{ object: "certificate" }} />
				<IconChevronDown data-icon="inline-end" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-56">
				<DropdownMenuItem onClick={() => showLetsEncryptDialog()}>
					<T id="lets-encrypt-via-http" />
				</DropdownMenuItem>
				<DropdownMenuItem onClick={() => showLetsEncryptDialog(true)}>
					<T id="lets-encrypt-via-dns" />
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem onClick={() => showCustomCertificateDialog()}>
					<T id="certificates.custom" />
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem onClick={() => showCustomCertificateDialog(undefined, "mtls")}>mTLS</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

const searchValues = (cert: Certificate) => [cert.niceName, ...cert.domainNames];

function CertificateList() {
	const {
		data = [],
		isLoading,
		error,
	} = useCertificates(["owner", "dead_hosts", "proxy_hosts", "redirection_hosts", "streams"]);
	const usage = useMemo(() => usageOf(data), [data]);
	const { data: me } = useUser("me");
	const canManage = hasPermission(CERTIFICATES, MANAGE, me?.permissions, me?.roles);

	const certificates: ObjectType<Certificate> = useMemo(
		() => ({
			object: "certificate",
			countKey: "certificates.count",
			queryKeys: ["certificates", "certificate"],
			section: CERTIFICATES,
			name: nameOf,
			detail: providerLabel,
			remove: (cert) => deleteCertificate(cert.id),
			edit: (cert) => showCustomCertificateDialog(cert),
			canEdit: (cert) => canManage && (cert.provider === "other" || cert.provider === "mtls"),
			canDelete: (cert) => !usage(cert).inUse,
			lockedReason: (cert) =>
				usage(cert).inUse ? intl.formatMessage({ id: "certificate.delete-in-use" }) : undefined,
			viewItems: (cert) =>
				isLetsEncrypt(cert) &&
				!cert.meta?.dnsProvider && (
					<DropdownMenuItem onClick={() => showReachabilityDialog(cert.domainNames)}>
						<IconFlask />
						<T id="test" />
					</DropdownMenuItem>
				),
			menuItems: (cert) =>
				isLetsEncrypt(cert) && (
					<>
						<DropdownMenuItem onClick={() => showRenewCertificateDialog(cert.id)}>
							<IconRefresh />
							<T id="action.renew" />
						</DropdownMenuItem>
						<DropdownMenuItem onClick={() => download(cert)}>
							<IconDownload />
							<T id="action.download" />
						</DropdownMenuItem>
					</>
				),
		}),
		[usage, canManage],
	);

	const columns = useMemo(() => {
		const column = createColumnHelper<Certificate>();
		return [
			column.accessor("id", {
				meta: { label: "column.id", className: "w-16" },
				cell: ({ getValue }) => <span className="text-muted-foreground tabular-nums">{getValue()}</span>,
			}),
			column.accessor(nameOf, {
				id: "domainNames",
				enableHiding: false,
				meta: { label: "column.name" },
				cell: ({ row }) => <Name cert={row.original} />,
			}),
			column.accessor(providerLabel, {
				id: "provider",
				meta: { label: "column.provider" },
			}),
			column.accessor((cert) => usage(cert).inUse, {
				id: "inUse",
				meta: { label: "column.status" },
				cell: ({ row }) => <InUse {...usage(row.original)} />,
			}),
			column.accessor("expiresOn", {
				meta: { label: "column.expires" },
				cell: ({ row }) => <Expires cert={row.original} />,
			}),
			column.accessor("createdOn", {
				meta: { label: "column.created" },
				cell: ({ row }) => <Created host={row.original} />,
			}),
		] as ColumnDef<Certificate, any>[];
	}, [usage]);

	if (isLoading) {
		return <Loading />;
	}

	if (error) {
		return (
			<Alert variant="destructive">
				<AlertDescription>
					<T id={error.message} />
				</AlertDescription>
			</Alert>
		);
	}

	return (
		<DataList
			type={certificates}
			data={data}
			columns={columns}
			renderCard={(cert) => (
				<div className="space-y-3">
					<Name cert={cert} />
					<div className="flex items-start justify-between gap-3">
						<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
							<span className="text-muted-foreground">{providerLabel(cert)}</span>
							<Expires cert={cert} />
							<InUse {...usage(cert)} />
						</div>
						<RowActions type={certificates} row={cert} />
					</div>
				</div>
			)}
			summary={intl.formatMessage(
				{ id: "certificates.summary" },
				{ count: data.length, b: (chunks) => <strong>{chunks}</strong> },
			)}
			caption={intl.formatMessage({ id: "certificates" })}
			columnsKey="npmplus-columns-certificates"
			searchValues={searchValues}
			actions={
				<HasPermission section={CERTIFICATES} permission={MANAGE} hideError>
					<AddMenu />
				</HasPermission>
			}
			empty={
				<EmptyState object="certificate" objects="certificates" section={CERTIFICATES} action={<AddMenu />} />
			}
		/>
	);
}

export default function Certificates() {
	return (
		<>
			<PageHeader
				title={<T id="certificates" />}
				description={<T id="certificates.description" />}
				actions={
					<Button variant="outline" onClick={() => showHelpDialog("Certificates")}>
						<IconHelp data-icon="inline-start" />
						<T id="help" />
					</Button>
				}
			/>
			<HasPermission section={CERTIFICATES} permission={VIEW}>
				<CertificateList />
			</HasPermission>
		</>
	);
}
