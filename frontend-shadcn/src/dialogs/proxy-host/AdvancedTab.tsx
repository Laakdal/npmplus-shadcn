import { CodeField } from "src/components/form/CodeField";
import { T } from "src/locale";

export function AdvancedTab() {
	return <CodeField name="advancedConfig" label={<T id="nginx-config.label" />} minHeight={200} />;
}
