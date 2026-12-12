import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { CodeField } from "src/components/form/CodeField";
import { type FormCardDef, FormDialog } from "src/dialogs/FormDialog";
import { advancedCard, tlsCard } from "src/dialogs/host/cards";
import { useProxyHost, useSetProxyHost } from "src/hooks";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { PROXY_HOSTS } from "src/modules/Permissions";
import { DetailsTab } from "./DetailsTab";
import { LocationsTab } from "./LocationsTab";
import { OptionFields } from "./OptionFields";
import { optionChanges, type ProxyHostValues, toFormValues, toPayload } from "./values";

const cards: FormCardDef<ProxyHostValues>[] = [
	{
		id: "options",
		title: <T id="section.options" />,
		summary: <T id="section.options.summary" />,
		fields: ["npmplusAuthRequestUpstream"],
		changes: optionChanges,
		content: (
			<>
				<OptionFields />
				<CodeField name="npmplusLocationConfig" label={<T id="host.location-config" />} collapsible />
			</>
		),
	},
	tlsCard,
	{
		id: "locations",
		title: <T id="column.custom-locations" />,
		summary: <T id="section.locations.summary" />,
		fields: ["locations"],
		changes: ({ locations }) => locations.length,
		badge: (count) => <T id="section.locations" data={{ count }} />,
		content: <LocationsTab />,
	},
	advancedCard,
];

interface ShowProps {
	hostId: number | "new";
	clone: boolean;
}

const ProxyHostDialog = EasyModal.create(({ hostId, clone, remove }: ShowProps & InnerModalProps) => {
	const { data, error } = useProxyHost(hostId, { gcTime: 0 });
	const { mutateAsync: setProxyHost } = useSetProxyHost();
	const savedId = hostId === "new" || clone ? undefined : hostId;

	const save = async (values: ProxyHostValues) => {
		await setProxyHost(toPayload(values, savedId));
		showObjectSuccess("proxy-host", "saved");
	};

	return (
		<FormDialog
			title={<T id={savedId ? "object.edit" : "object.add"} tData={{ object: "proxy-host" }} />}
			section={PROXY_HOSTS}
			main={<DetailsTab />}
			cards={cards}
			foldCards
			initialValues={data && toFormValues(data)}
			loadError={error}
			onSubmit={save}
			remove={remove}
		/>
	);
});

export const showProxyHostDialog = (hostId: number | "new", clone = false): void => {
	EasyModal.show(ProxyHostDialog, { hostId, clone });
};
