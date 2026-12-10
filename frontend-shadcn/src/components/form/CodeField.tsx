import CodeEditor from "@uiw/react-textarea-code-editor";
import type { ReactNode } from "react";
import { Field, FieldDescription, FieldLabel } from "src/components/ui/field";
import { useTheme } from "src/hooks";
import { intl } from "src/locale";
import { useControl } from "./useControl";
import "@uiw/react-textarea-code-editor/dist.css";

interface Props {
	name: string;
	label: ReactNode;
	minHeight?: number;
	language?: string;
	placeholder?: string;
	description?: ReactNode;
}
export function CodeField({
	name,
	label,
	minHeight = 170,
	language = "nginx",
	placeholder = intl.formatMessage({ id: "nginx-config.placeholder" }),
	description,
}: Props) {
	const { theme } = useTheme();
	const { id, value, setValue } = useControl<string>(name);
	return (
		<Field>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<CodeEditor
				id={id}
				language={language}
				data-color-mode={theme}
				className="rounded-lg border border-input bg-transparent! font-mono! text-[13px]! focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30! [&_.token.punctuation]:text-foreground!"
				placeholder={placeholder}
				padding={12}
				minHeight={minHeight}
				indentWidth={2}
				value={value ?? ""}
				onChange={(event) => setValue(event.target.value)}
				// False skips the editor's own handling, which turns Tab into spaces and traps the keyboard.
				onKeyDown={(event) => event.key !== "Tab"}
			/>
			{description && <FieldDescription>{description}</FieldDescription>}
		</Field>
	);
}
