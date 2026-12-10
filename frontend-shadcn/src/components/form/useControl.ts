import { type FieldValidator, useField, useFormikContext } from "formik";
import { useId } from "react";

/** What every form control needs to tie its value, label and error to one Formik field. */
export function useControl<Value>(name: string, validate?: FieldValidator) {
	const id = useId();
	const { setFieldValue, setFieldTouched } = useFormikContext();
	const [{ value }, { error, touched }] = useField<Value>({ name, validate });
	const message = touched ? error : undefined;
	const errorId = `${id}-error`;

	return {
		id,
		value,
		error: message,
		errorId,
		setValue: (next: Value) => setFieldValue(name, next),
		setTouched: (validate = true) => setFieldTouched(name, true, validate),
		aria: { "aria-invalid": Boolean(message), "aria-describedby": message ? errorId : undefined },
	};
}
