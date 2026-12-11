import { IconPlus, IconTrash } from "@tabler/icons-react";
import { useFormikContext } from "formik";
import { AccessField } from "src/components/form/AccessField";
import { CodeField } from "src/components/form/CodeField";
import { SelectField } from "src/components/form/SelectField";
import { SwitchField } from "src/components/form/SwitchField";
import { TextField } from "src/components/form/TextField";
import { Button } from "src/components/ui/button";
import { intl, T } from "src/locale";
import { DestinationFields } from "./DestinationFields";
import { MoreOptions } from "./MoreOptions";
import { type LocationValues, locationUsesMoreOptions, newLocation, type ProxyHostValues } from "./values";

// A location that was just removed is checked once more, with no value.
const required = (value?: string) =>
	value === undefined || value.trim() ? undefined : intl.formatMessage({ id: "error.required" });

function LocationCard({
	location,
	index,
	onRemove,
}: {
	location: LocationValues;
	index: number;
	onRemove: () => void;
}) {
	const path = `locations.${index}`;
	const title = intl.formatMessage({ id: "location.title" }, { number: index + 1 });
	const matchTypes = [
		{ value: "", label: intl.formatMessage({ id: "location.match.prefix" }) },
		...["@", "= ", "~ ", "~* ", "^~ "].map((value) => ({ value, label: value.trim() })),
	];

	return (
		<fieldset aria-label={title} className="min-w-0 space-y-4 rounded-lg border p-4">
			<div className="flex items-center justify-between gap-4">
				<h3 className="font-medium">{title}</h3>
				<div className="flex items-center gap-3">
					<SwitchField name={`${path}.npmplusEnabled`} label={<T id="enabled" />} defaultValue />
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={intl.formatMessage({ id: "action.remove-item" }, { item: title })}
						onClick={onRemove}
					>
						<IconTrash />
					</Button>
				</div>
			</div>
			<div className="grid grid-cols-[8rem_1fr] gap-4">
				<SelectField name={`${path}.locationType`} label={<T id="location.match" />} options={matchTypes} />
				<TextField
					name={`${path}.path`}
					label={<T id="location.path" />}
					placeholder="/path"
					validate={required}
				/>
			</div>
			<DestinationFields
				path={path}
				hostPlaceholder="10.0.0.1/path/"
				validateHost={location.forwardScheme === "empty" ? undefined : required}
			/>
			<MoreOptions path={path} startsOpen={locationUsesMoreOptions(location)}>
				<AccessField
					name={`${path}.npmplusAccessListIds`}
					typeName={`${path}.npmplusAccessListType`}
					label={<T id="column.access" />}
					allowGlobal
				/>
				<CodeField name={`${path}.advancedConfig`} label={<T id="nginx-config.label" />} collapsible />
			</MoreOptions>
		</fieldset>
	);
}

export function LocationsTab() {
	const { values, setFieldValue } = useFormikContext<ProxyHostValues>();
	const { locations } = values;
	return (
		<div className="space-y-4">
			{locations.map((location, index) => (
				<LocationCard
					key={location.uiKey}
					location={location}
					index={index}
					onRemove={() =>
						setFieldValue(
							"locations",
							locations.filter(({ uiKey }) => uiKey !== location.uiKey),
						)
					}
				/>
			))}
			<Button variant="outline" onClick={() => setFieldValue("locations", [...locations, newLocation()])}>
				<IconPlus data-icon="inline-start" />
				<T id="action.add-location" />
			</Button>
		</div>
	);
}

export function LocationsLabel() {
	const { values } = useFormikContext<ProxyHostValues>();
	return (
		<>
			<T id="column.custom-locations" />
			{values.locations.length > 0 && (
				<span className="text-xs text-muted-foreground">{values.locations.length}</span>
			)}
		</>
	);
}
