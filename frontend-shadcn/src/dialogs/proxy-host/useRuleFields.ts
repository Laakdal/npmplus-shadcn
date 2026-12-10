import { getIn, setIn, useFormikContext } from "formik";
import { applyRules, isDisabled, type RuleFields } from "./values";

/**
 * Props for the fields that follow the option rules. `path` is the Formik path of a custom location,
 * or empty for the host itself.
 */
export function useRuleFields(path = "") {
	const { values, setValues } = useFormikContext<any>();
	const current: RuleFields = path ? getIn(values, path) : values;

	return (field: string) => ({
		name: path ? `${path}.${field}` : field,
		disabled: isDisabled(current, field),
		onValueChange: (value: unknown) =>
			setValues((latest: any) =>
				path
					? setIn(latest, path, applyRules(getIn(latest, path), field, value))
					: applyRules(latest, field, value),
			),
	});
}
