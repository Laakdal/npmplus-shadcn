import { getIn, useFormikContext } from "formik";
import { SelectField } from "src/components/form/SelectField";
import { SwitchField } from "src/components/form/SwitchField";
import { TextField } from "src/components/form/TextField";
import { intl, T } from "src/locale";
import { validateUpstreamUrl } from "src/modules/Validations";
import { useRuleFields } from "./useRuleFields";

const same = (value: string) => ({ value, label: value });

const frameOptions = ["SAMEORIGIN", "DENY", "none", "upstream"].map(same);

const authOptions = [
	...["none", "anubis", "tinyauth", "oauth2proxy", "voidauth"].map(same),
	{ value: "authelia", label: "authelia (modern)" },
	...["authentik", "authentik-send-basic-auth"].map(same),
];

const switches = {
	npmplusNoindex: "host.flags.send-noindex",
	npmplusCrowdsecAppsec: "host.flags.disable-crowdsec-appsec",
	npmplusProxyRequestBuffering: "host.flags.disable-request-buffering",
	npmplusProxyResponseBuffering: "host.flags.disable-response-buffering",
	npmplusUpstreamCompression: "host.flags.upstream-compression",
	npmplusDisableUriSanitisation: "host.flags.disable-uri-sanitisation",
	npmplusSpoofHostHeader: "host.flags.spoof-host-header",
	npmplusFancyindex: "host.flags.fancyindex",
};

/** The less common options, shared by a host and its custom locations. */
export function OptionFields({ path }: { path?: string }) {
	const { values } = useFormikContext();
	const ruleField = useRuleFields(path);
	const authRequest = ruleField("npmplusAuthRequest").name;

	return (
		<div className="divide-y">
			{Object.entries(switches).map(([field, label]) => (
				<SwitchField key={field} {...ruleField(field)} label={<T id={label} />} />
			))}
			<SelectField
				name={ruleField("npmplusXFrameOptions").name}
				label="X-Frame-Options"
				options={frameOptions}
				inline
				className="py-2"
			/>
			<SelectField
				name={authRequest}
				label={<T id="host.auth-request" />}
				options={authOptions}
				inline
				className="py-2"
			/>
			{(getIn(values, authRequest) ?? "none") !== "none" && (
				<TextField
					name={ruleField("npmplusAuthRequestUpstream").name}
					label={<T id="host.auth-request-upstream" />}
					placeholder={intl.formatMessage({ id: "host.auth-request-upstream.placeholder" })}
					validate={validateUpstreamUrl()}
					className="py-3"
				/>
			)}
		</div>
	);
}
