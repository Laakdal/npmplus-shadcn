import { IconX } from "@tabler/icons-react";
import { useFormikContext } from "formik";
import type { KeyboardEvent, ReactNode } from "react";
import { Button } from "src/components/ui/button";
import { Field, FieldError, FieldLabel } from "src/components/ui/field";
import { intl } from "src/locale";
import { validateDomain, validateDomains } from "src/modules/Validations";
import { useControl } from "./useControl";

interface Props {
	name: string;
	label: ReactNode;
	allowWildcards?: boolean;
}

/**
 * The text still being typed lives in Formik's `status.draft`, so FormDialog can count it as an unsaved change.
 */
export function DomainNamesField({ name, label, allowWildcards = false }: Props) {
	const { status, setStatus } = useFormikContext();
	const draft: string = status?.draft ?? "";
	const isValid = validateDomain(allowWildcards);

	const split = (text: string) => text.split(/[\s,]+/).filter(Boolean);

	const validate = (domains: string[]) => {
		const invalid = split(draft).find((domain) => !isValid(domain));
		return invalid
			? intl.formatMessage({ id: "error.invalid-domain" }, { domain: invalid })
			: validateDomains(allowWildcards)(domains);
	};

	const { id, value, error, errorId, setValue, setTouched, aria } = useControl<string[]>(name, validate);

	const add = (domains: string[], rest = "") => {
		if (!domains.every(isValid)) return false;
		setStatus({ ...status, draft: rest });
		setValue([...new Set([...value, ...domains])]);
		return true;
	};

	const onType = (text: string) => {
		const separated = /^(.*[\s,])([^\s,]*)$/s.exec(text);
		if (!separated || !add(split(separated[1]), separated[2])) setStatus({ ...status, draft: text });
	};

	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key === "Enter" && draft.trim() && !event.nativeEvent.isComposing) {
			event.preventDefault();
			add(split(draft));
		}
		if (event.key === "Backspace" && !draft && value.length) {
			setValue(value.slice(0, -1));
		}
	};

	return (
		<Field data-invalid={Boolean(error)}>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<div
				data-slot="domain-names"
				className="bg-field flex min-h-(--field-height) flex-wrap items-center gap-1 rounded-lg border border-field-edge px-1 py-1 text-sm transition-colors focus-within:border-field-focus focus-within:ring-[0.5px] focus-within:ring-field-focus has-aria-invalid:border-destructive"
			>
				{value.map((domain) => (
					<span
						key={domain}
						className="flex min-h-6 max-w-full items-center rounded-sm bg-foreground/10 pl-2 text-foreground"
					>
						<span className="min-w-0 break-all">{domain}</span>
						<Button
							variant="ghost"
							size="icon-xs"
							aria-label={intl.formatMessage({ id: "action.remove-item" }, { item: domain })}
							onClick={() => setValue(value.filter((item) => item !== domain))}
						>
							<IconX />
						</Button>
					</span>
				))}
				<input
					id={id}
					type="text"
					autoComplete="off"
					autoCapitalize="none"
					spellCheck={false}
					className="h-6 min-w-40 flex-1 bg-transparent px-1.5 outline-none placeholder:text-muted-foreground"
					placeholder={value.length ? undefined : intl.formatMessage({ id: "domain-names.placeholder" })}
					value={draft}
					onChange={(event) => onType(event.target.value)}
					onKeyDown={onKeyDown}
					onBlur={() => {
						// Adding has checked the new list already. Checking again here would use the list from before.
						setTouched(!(draft.trim() && add(split(draft))));
					}}
					{...aria}
				/>
			</div>
			{error && <FieldError id={errorId}>{error}</FieldError>}
		</Field>
	);
}
