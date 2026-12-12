import { useFormikContext } from "formik";
import { CodeField } from "src/components/form/CodeField";
import { T } from "src/locale";

export function AdvancedTab() {
	return <CodeField name="advancedConfig" label={<T id="nginx-config.label" />} minHeight={200} />;
}

export function AdvancedLabel() {
	const { values } = useFormikContext<{ advancedConfig: string }>();
	return (
		<>
			<T id="domains.advanced" />
			{values.advancedConfig.trim() && " *"}
		</>
	);
}
