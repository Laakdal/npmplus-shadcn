import { IconPlus, IconX } from "@tabler/icons-react";
import { useField, useFormikContext } from "formik";
import { useRef, useState } from "react";
import type { AccessListClient } from "src/api/backend";
import { OptionSelect, type SelectOption } from "src/components/form/OptionSelect";
import { Button } from "src/components/ui/button";
import { FieldDescription, FieldError } from "src/components/ui/field";
import { Input } from "src/components/ui/input";
import { intl, T } from "src/locale";
import type { AccessListValues } from "./values";

const blank: AccessListClient = { directive: "allow", address: "" };
const rowClass = "grid grid-cols-[7rem_1fr_2rem] items-center gap-2";
// The Reference's pattern [^lL]+ keeps "all" for the last rule.
const badAddress = (address: string) => /[lL]/.test(address);

const lastRule: AccessListClient = { directive: "deny", address: "all" };

const withLastRule = (saved: AccessListClient[]): AccessListClient[] => {
	const rows = saved.at(-1)?.address?.trim().toLowerCase() === "all" ? saved : [...saved, lastRule];
	return rows.length === 1 ? [blank, ...rows] : rows;
};

/** As the Reference's AccessClientFields: rules in order, then a last rule for "all" whose directive can change. */
export function RulesFields() {
	const { initialValues, setFieldValue } = useFormikContext<AccessListValues>();
	const [rows, setRows] = useState(() => withLastRule(initialValues.clients));
	const shown = useRef(rows);
	shown.current = rows;
	const [, { error, touched }] = useField<AccessListClient[]>({
		name: "clients",
		validate: () =>
			shown.current.slice(0, -1).some(({ address }) => badAddress(address))
				? intl.formatMessage({ id: "access-list.rule-source.invalid" })
				: undefined,
	});
	const message = touched ? error : undefined;

	const update = (next: AccessListClient[]) => {
		setRows(next.length === 1 ? next.toSpliced(0, 0, blank) : next);
		setFieldValue(
			"clients",
			next.filter(({ address }) => address?.trim() !== ""),
		);
	};
	const change = <K extends "directive" | "address">(index: number, field: K, value: AccessListClient[K]) =>
		update(rows.with(index, { ...rows[index], [field]: value }));
	const directives: SelectOption<AccessListClient["directive"]>[] = [
		{ value: "allow", label: intl.formatMessage({ id: "action.allow" }) },
		{ value: "deny", label: intl.formatMessage({ id: "action.deny" }) },
	];
	const last = rows.length - 1;

	return (
		<div className="space-y-2">
			<FieldDescription>
				<T id="access-list.help.rules-order" />
			</FieldDescription>
			{rows.slice(0, -1).map((row, index) => {
				const invalid = Boolean(message) && badAddress(row.address);
				const label = row.address || `${intl.formatMessage({ id: "column.rules" })} ${index + 1}`;
				return (
					<div key={index} className={rowClass}>
						<OptionSelect
							aria-label={intl.formatMessage({ id: "column.access" })}
							options={directives}
							value={row.directive}
							onValueChange={(value) => change(index, "directive", value)}
						/>
						<Input
							aria-label={intl.formatMessage({ id: "column.source" })}
							aria-invalid={invalid}
							autoComplete="off"
							value={row.address}
							placeholder={intl.formatMessage({ id: "access-list.rule-source.placeholder" })}
							onChange={(event) => change(index, "address", event.target.value)}
						/>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label={intl.formatMessage({ id: "action.remove-item" }, { item: label })}
							onClick={() => update(rows.toSpliced(index, 1))}
						>
							<IconX />
						</Button>
					</div>
				);
			})}
			{message && <FieldError>{message}</FieldError>}
			<Button variant="outline" onClick={() => setRows(rows.toSpliced(last, 0, blank))}>
				<IconPlus data-icon="inline-start" />
				<T id="action.add" />
			</Button>
			<FieldDescription className="pt-2">
				<T id="access-list.help-rules-last" />
			</FieldDescription>
			<div className={rowClass}>
				<OptionSelect
					aria-label={intl.formatMessage({ id: "access-list.last-rule" })}
					options={directives}
					value={rows[last].directive}
					onValueChange={(value) => change(last, "directive", value)}
				/>
				<Input aria-label={intl.formatMessage({ id: "column.source" })} value="all" disabled />
			</div>
		</div>
	);
}
