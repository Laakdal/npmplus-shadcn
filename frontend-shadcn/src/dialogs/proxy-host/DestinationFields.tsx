import { SelectField } from "src/components/form/SelectField";
import { TextField } from "src/components/form/TextField";
import { intl, T } from "src/locale";
import { useRuleFields } from "./useRuleFields";

const schemes = [
	{ value: "http", label: "http://" },
	{ value: "https", label: "https://" },
	{ value: "path", label: "path:" },
	{ value: "empty", label: "empty" },
	{ value: "grpc", label: "grpc://" },
	{ value: "grpcs", label: "grpcs://" },
];

const validatePort = (value: number | string) =>
	value === "" || value == null || (/^[0-9]+$/.test(`${value}`) && +value >= 1 && +value <= 65535)
		? undefined
		: intl.formatMessage({ id: "error.invalid-port" });

interface Props {
	path?: string;
	hostPlaceholder: string;
	validateHost?: (value: string) => string | undefined;
}
export function DestinationFields({ path, hostPlaceholder, validateHost }: Props) {
	const ruleField = useRuleFields(path);
	const scheme = ruleField("forwardScheme");
	const host = ruleField("forwardHost");
	return (
		<div className="grid gap-4 sm:grid-cols-[8rem_1fr_8rem]">
			<SelectField
				name={scheme.name}
				onValueChange={scheme.onValueChange}
				label={<T id="host.forward-scheme" />}
				options={schemes}
			/>
			<TextField
				name={host.name}
				onValueChange={host.onValueChange}
				label={<T id="proxy-host.forward-host-path" />}
				placeholder={hostPlaceholder}
				validate={validateHost}
			/>
			<TextField
				name={ruleField("forwardPort").name}
				label={<T id="host.forward-port" />}
				placeholder="8081"
				inputMode="numeric"
				validate={validatePort}
			/>
		</div>
	);
}
