import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { cn } from "cn";
import { useFormikContext } from "formik";
import type { ReactNode } from "react";
import { intl, T } from "src/locale";
import { ALL, HIDDEN, MANAGE, USER, VIEW } from "src/modules/Permissions";
import { hiddenLocked, type Level, type PermissionSection, sections, setLevel, type UserValues } from "./values";

interface Choice<V> {
	value: V;
	label: string;
	disabled?: boolean;
}

function Choices<V extends string>({
	label,
	value,
	choices,
	onChange,
}: {
	label: string;
	value: V;
	choices: Choice<V>[];
	onChange: (value: V) => void;
}) {
	return (
		<div className="flex min-h-10 flex-wrap items-center justify-between gap-2 py-2">
			<span className="text-sm">{label}</span>
			<RadioGroup
				aria-label={label}
				value={value}
				onValueChange={(next) => onChange(next as V)}
				className="inline-flex rounded-md border bg-background p-0.5"
			>
				{choices.map((choice) => (
					<Radio.Root
						key={choice.value}
						value={choice.value}
						disabled={choice.disabled}
						className={cn(
							"cursor-pointer rounded-sm px-2.5 py-1 text-xs font-medium text-muted-foreground outline-none select-none",
							"focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:bg-muted data-checked:text-foreground",
							"data-disabled:cursor-not-allowed data-disabled:opacity-50",
						)}
					>
						{choice.label}
					</Radio.Root>
				))}
			</RadioGroup>
		</div>
	);
}

const text = (id: string) => intl.formatMessage({ id });

/** Who sees what: the original's permissions popup, as a card. Administrators see everything but their visibility. */
export function PermissionsFields(): ReactNode {
	const { values, setFieldValue } = useFormikContext<UserValues>();
	const { permissions, isAdmin } = values;
	const levels = (section: PermissionSection): Choice<Level>[] => [
		{ value: MANAGE, label: text("permissions.manage") },
		{ value: VIEW, label: text("permissions.view") },
		{ value: HIDDEN, label: text("permissions.hidden"), disabled: hiddenLocked(permissions, section) },
	];
	return (
		<div className="divide-y divide-divider">
			<Choices
				label={text("permissions.visibility.title")}
				value={permissions.visibility}
				choices={[
					{ value: USER, label: text("permissions.visibility.user") },
					{ value: ALL, label: text("permissions.visibility.all") },
				]}
				onChange={(visibility) => setFieldValue("permissions", { ...permissions, visibility })}
			/>
			{isAdmin ? (
				<p className="py-2 text-sm text-muted-foreground">
					<T id="user.admin-sees-all" />
				</p>
			) : (
				sections.map((section) => (
					<Choices
						key={section}
						label={text(kebab(section))}
						value={permissions[section]}
						choices={levels(section)}
						onChange={(level) => setFieldValue("permissions", setLevel(permissions, section, level))}
					/>
				))
			)}
		</div>
	);
}

/** "proxyHosts" becomes "proxy-hosts", the locale key of the section's name. */
const kebab = (section: string) => section.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
