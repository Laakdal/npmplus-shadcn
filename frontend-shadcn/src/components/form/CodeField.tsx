import CodeEditor from "@uiw/react-textarea-code-editor";
import type { ReactNode } from "react";
import { Field, FieldLabel } from "src/components/ui/field";
import { useTheme } from "src/hooks";
import { intl } from "src/locale";
import { useControl } from "./useControl";
import "@uiw/react-textarea-code-editor/dist.css";

interface Props {
	name: string;
	label: ReactNode;
	minHeight?: number;
}
export function CodeField({ name, label, minHeight = 170 }: Props) {
	const { theme } = useTheme();
	const { id, value, setValue } = useControl<string>(name);
	return (
		<Field>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<CodeEditor
				id={id}
				language="nginx"
				data-color-mode={theme}
				className="rounded-lg border border-input font-mono! text-[13px]!"
				placeholder={intl.formatMessage({ id: "nginx-config.placeholder" })}
				padding={12}
				minHeight={minHeight}
				indentWidth={2}
				value={value}
				onChange={(event) => setValue(event.target.value)}
			/>
		</Field>
	);
}
