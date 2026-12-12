import CodeEditor from "@uiw/react-textarea-code-editor";
import type { FieldValidator } from "formik";
import type { ReactNode } from "react";
import { Collapsible, CollapsibleContent } from "src/components/ui/collapsible";
import { Field, FieldDescription, FieldError, FieldLabel } from "src/components/ui/field";
import { useTheme } from "src/hooks";
import { intl } from "src/locale";
import { DisclosureTrigger } from "./DisclosureTrigger";
import { useControl } from "./useControl";
import "@uiw/react-textarea-code-editor/dist.css";

interface Props {
	name: string;
	label: ReactNode;
	minHeight?: number;
	language?: string;
	placeholder?: string;
	description?: ReactNode;
	/** Starts closed, unless it already has text. */
	collapsible?: boolean;
	validate?: FieldValidator;
}
export function CodeField({
	name,
	label,
	minHeight = 170,
	language = "nginx",
	placeholder = intl.formatMessage({ id: "nginx-config.placeholder" }),
	description,
	collapsible,
	validate,
}: Props) {
	const { theme } = useTheme();
	const { id, value, error, errorId, setValue, setTouched, aria } = useControl<string>(name, validate);
	const labelId = `${id}-label`;
	const editor = (
		<CodeEditor
			id={id}
			aria-labelledby={labelId}
			language={language}
			data-color-mode={theme}
			className="rounded-lg border border-field-edge bg-field! font-mono! text-[13px]! focus-within:border-field-focus focus-within:ring-[0.5px] focus-within:ring-field-focus! [&_.token.punctuation]:text-foreground!"
			placeholder={placeholder}
			padding={12}
			minHeight={minHeight}
			indentWidth={2}
			value={value ?? ""}
			onChange={(event) => setValue(event.target.value)}
			onBlur={() => setTouched()}
			{...aria}
			// False skips the editor's own handling, which turns Tab into spaces and traps the keyboard.
			onKeyDown={(event) => event.key !== "Tab"}
		/>
	);

	if (collapsible) {
		return (
			<Collapsible defaultOpen={Boolean(value?.trim())}>
				<DisclosureTrigger id={labelId}>{label}</DisclosureTrigger>
				<CollapsibleContent className="pt-2">{editor}</CollapsibleContent>
			</Collapsible>
		);
	}
	return (
		<Field data-invalid={Boolean(error)}>
			<FieldLabel id={labelId} htmlFor={id}>
				{label}
			</FieldLabel>
			{editor}
			{description && <FieldDescription>{description}</FieldDescription>}
			{error && <FieldError id={errorId}>{error}</FieldError>}
		</Field>
	);
}
