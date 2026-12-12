import { intlFormat, isValid } from "date-fns";
import { getIn, setIn, useFormikContext } from "formik";
import type { Certificate } from "src/api/backend";
import { Field, FieldError } from "src/components/ui/field";
import { useLocaleState } from "src/context";
import { useCertificates } from "src/hooks";
import { intl, parseDate, T } from "src/locale";
import { DnsProviderFields } from "./DnsProviderFields";
import { SearchSelect } from "./SearchSelect";
import { SwitchField } from "./SwitchField";

const MTLS_ID = "meta.npmplusMtlsCertificateId";
const MTLS_OPTIONAL = "meta.npmplusMtlsVerifyClientOptional";

// The certificate keeps its own copy of these, so a host that doesn't request one has no use for them.
const noDns = {
	"meta.dnsProvider": undefined,
	"meta.dnsProviderCredentials": undefined,
	"meta.propagationSeconds": undefined,
};
const noRequest = { ...noDns, "meta.dnsChallenge": undefined, "meta.reuseKey": undefined };

const setAll = (values: any, changes: Record<string, unknown>) =>
	Object.entries(changes).reduce((next, [field, value]) => setIn(next, field, value), values);

const formatDate = (value: string, locale = "en-US") => {
	const date = parseDate(value);
	return date && isValid(date) ? intlFormat(date, { dateStyle: "medium" }, { locale }) : value;
};

const turnedOff = (values: Record<string, unknown>, fields: string[]) =>
	Object.fromEntries(fields.filter((field) => field in values).map((field) => [field, false]));

interface Props {
	/** Streams have no certificate requests and no HTTP options. */
	http?: boolean;
	disabled?: boolean;
}

export function CertificateFields({ http = true, disabled = false }: Props) {
	const { locale } = useLocaleState();
	const { data: certificates = [], error } = useCertificates();
	const { values, setValues } = useFormikContext<any>();

	const { certificateId, sslForced, hstsEnabled, meta } = values;
	const isNew = certificateId === "new";
	const isSaved = certificateId > 0;
	const hasCertificate = isNew || isSaved;

	const change = (changes: Record<string, unknown>) => setValues((latest: any) => setAll(latest, changes));

	const changeCertificate = (id: number | "new") =>
		change({
			certificateId: id,
			...(id === "new" ? {} : noRequest),
			...(id === "new" || id === 0 ? { [MTLS_ID]: 0, [MTLS_OPTIONAL]: false } : {}),
			...(id === 0
				? turnedOff(values, ["sslForced", "npmplusHttp3Support", "hstsEnabled", "hstsSubdomains"])
				: {}),
		});

	const toOption = ({ id, niceName, expiresOn }: Certificate) => ({
		value: id,
		label: niceName,
		description: intl.formatMessage(
			{ id: "expires.on" },
			{ date: expiresOn ? formatDate(expiresOn, locale) : "N/A" },
		),
	});
	const none = { value: 0, label: intl.formatMessage({ id: "certificate.none.title" }) };

	return (
		<div className="space-y-5">
			{error && (
				<Field data-invalid>
					<FieldError>
						<T id={error.message} />
					</FieldError>
				</Field>
			)}
			<SearchSelect<number | "new">
				name="certificateId"
				label={<T id="ssl-certificate" />}
				onValueChange={changeCertificate}
				disabled={disabled}
				options={[
					none,
					...(http
						? [
								{
									value: "new" as const,
									label: intl.formatMessage({ id: "certificates.request.title" }),
									description: intl.formatMessage({ id: "certificates.request.subtitle" }),
								},
							]
						: []),
					...certificates.filter(({ provider }) => provider !== "mtls").map(toOption),
				]}
			/>
			{isNew && (
				<div className="rounded-lg border px-4 py-2">
					<SwitchField name="meta.reuseKey" label={<T id="domains.reuse-key" />} />
					<SwitchField
						name="meta.dnsChallenge"
						label={<T id="domains.use-dns" />}
						onValueChange={(checked) => change({ "meta.dnsChallenge": checked, ...(checked ? {} : noDns) })}
					/>
					{meta.dnsChallenge && <DnsProviderFields />}
				</div>
			)}
			{http && (
				<div className="divide-y divide-divider">
					<SwitchField
						name="sslForced"
						label={<T id="domains.force-ssl" />}
						disabled={!hasCertificate}
						onValueChange={(checked) =>
							change({
								sslForced: checked,
								// NPMplus refuses a field a host doesn't have, so only fields this form has are turned off.
								...(checked
									? {}
									: turnedOff(values, ["hstsEnabled", "hstsSubdomains", "trustForwardedProto"])),
							})
						}
					/>
					<SwitchField
						name="npmplusHttp3Support"
						label={<T id="domains.http3-support" />}
						disabled={!hasCertificate}
					/>
					<SwitchField
						name="hstsEnabled"
						label={<T id="domains.hsts-enabled" />}
						disabled={!hasCertificate || !sslForced}
						onValueChange={(checked) =>
							change({ hstsEnabled: checked, ...(checked ? {} : { hstsSubdomains: false }) })
						}
					/>
					<SwitchField
						name="hstsSubdomains"
						label={<T id="domains.hsts-subdomains" />}
						disabled={!hasCertificate || !hstsEnabled}
					/>
				</div>
			)}
			<SearchSelect<number>
				name={MTLS_ID}
				label={<T id="mtls-certificate" />}
				disabled={disabled || !isSaved}
				onValueChange={(id) => change({ [MTLS_ID]: id, ...(id > 0 ? {} : { [MTLS_OPTIONAL]: false }) })}
				options={[none, ...certificates.filter(({ provider }) => provider === "mtls").map(toOption)]}
				placeholder={intl.formatMessage({ id: "certificate.none.title" })}
			/>
			<SwitchField
				name={MTLS_OPTIONAL}
				label={<T id="domains.mtls-verify-client-optional" />}
				disabled={disabled || !isSaved || !(getIn(values, MTLS_ID) > 0)}
			/>
		</div>
	);
}
