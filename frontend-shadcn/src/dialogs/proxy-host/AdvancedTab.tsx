import { useFormikContext } from "formik";
import { CodeField } from "src/components/form/CodeField";
import { TextField } from "src/components/form/TextField";
import { useDirectorySuggestions, useProxyHosts } from "src/hooks";
import { intl, T } from "src/locale";
import type { ProxyHostValues } from "./values";

export function AdvancedTab() {
	const { data: hosts } = useProxyHosts();
	return (
		<div className="space-y-5">
			<CodeField name="advancedConfig" label={<T id="nginx-config.label" />} minHeight={200} />
			<TextField
				name="meta.directory"
				label={<T id="proxy-host.directory" />}
				placeholder={intl.formatMessage({ id: "proxy-host.directory.placeholder" })}
				suggestions={useDirectorySuggestions(hosts)}
			/>
		</div>
	);
}

export function AdvancedLabel() {
	const { values } = useFormikContext<ProxyHostValues>();
	return (
		<>
			<T id="domains.advanced" />
			{values.advancedConfig.trim() && " *"}
		</>
	);
}
