import { IconPlus, IconX } from "@tabler/icons-react";
import { useFormikContext } from "formik";
import { useState } from "react";
import type { AccessListItem } from "src/api/backend";
import { Button } from "src/components/ui/button";
import { Input } from "src/components/ui/input";
import { intl, T } from "src/locale";
import type { AccessListValues } from "./values";

const blank: AccessListItem = { username: "", password: "" };
const rowClass = "grid grid-cols-[1fr_1fr_2rem] items-center gap-2";

/** As the Reference's BasicAuthFields: always one row to type in, and users without a name aren't sent. */
export function UsersFields() {
	const { initialValues, setFieldValue } = useFormikContext<AccessListValues>();
	const saved = initialValues.items;
	const [rows, setRows] = useState<AccessListItem[]>(saved.length ? saved : [blank]);

	const update = (next: AccessListItem[]) => {
		setRows(next.length ? next : [blank]);
		setFieldValue(
			"items",
			next.filter(({ username }) => username?.trim() !== ""),
		);
	};
	const change = (index: number, field: keyof AccessListItem, value: string) =>
		update(rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));

	return (
		<div className="space-y-2">
			<div className={`${rowClass} text-sm font-medium`}>
				<span>
					<T id="username" />
				</span>
				<span>
					<T id="password" />
				</span>
			</div>
			{rows.map((row, index) => {
				const label = row.username || `${intl.formatMessage({ id: "username" })} ${index + 1}`;
				return (
					<div key={index} className={rowClass}>
						<Input
							aria-label={intl.formatMessage({ id: "username" })}
							autoComplete="off"
							value={row.username}
							onChange={(event) => change(index, "username", event.target.value)}
						/>
						<Input
							aria-label={intl.formatMessage({ id: "password" })}
							type="password"
							autoComplete="off"
							value={row.password}
							placeholder={saved.some(({ username }) => username === row.username) ? "••••••••" : ""}
							onChange={(event) => change(index, "password", event.target.value)}
						/>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label={intl.formatMessage({ id: "action.remove-item" }, { item: label })}
							onClick={() => update(rows.filter((_, i) => i !== index))}
						>
							<IconX />
						</Button>
					</div>
				);
			})}
			<Button variant="outline" onClick={() => setRows([...rows, blank])}>
				<IconPlus data-icon="inline-start" />
				<T id="action.add" />
			</Button>
		</div>
	);
}
