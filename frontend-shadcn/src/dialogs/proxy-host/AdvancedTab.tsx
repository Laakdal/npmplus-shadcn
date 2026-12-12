import { useFormikContext } from "formik";
import { CodeField } from "src/components/form/CodeField";
import { T } from "src/locale";
import type { ProxyHostValues } from "./values";

export function AdvancedTab() {
	return <CodeField name="advancedConfig" label={<T id="nginx-config.label" />} minHeight={200} />;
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
