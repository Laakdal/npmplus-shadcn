import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { CertificateFields } from "src/components/form/CertificateFields";
import { CodeField } from "src/components/form/CodeField";
import { advancedChanges, tlsChanges } from "src/components/form/cardChanges";
import { customized, type FormCardDef, FormDialog } from "src/dialogs/FormDialog";
import { useProxyHost, useSetProxyHost } from "src/hooks";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { PROXY_HOSTS } from "src/modules/Permissions";
import { AdvancedTab } from "./AdvancedTab";
import { DetailsTab } from "./DetailsTab";
import { LocationsTab } from "./LocationsTab";
import { OptionFields } from "./OptionFields";
import { optionChanges, type ProxyHostValues, toFormValues, toPayload } from "./values";

const cards: FormCardDef<ProxyHostValues>[] = [
	{
		id: "tls",
		title: <T id="column.ssl" />,
		summary: <T id="section.tls.summary" />,
		fields: ["meta.propagationSeconds"],
		badge: (values) => customized(tlsChanges(values)),
		content: <CertificateFields />,
	},
	{
		id: "options",
		title: <T id="section.options" />,
		summary: <T id="section.options.summary" />,
		fields: ["npmplusAuthRequestUpstream"],
		badge: (values) => customized(optionChanges(values)),
		content: (
			<>
				<OptionFields />
				<CodeField name="npmplusLocationConfig" label={<T id="host.location-config" />} collapsible />
			</>
		),
	},
	{
		id: "locations",
		title: <T id="column.custom-locations" />,
		summary: <T id="section.locations.summary" />,
		fields: ["locations"],
		badge: ({ locations }) =>
			locations.length > 0 && <T id="section.locations" data={{ count: locations.length }} />,
		content: <LocationsTab />,
	},
	{
		id: "advanced",
		title: <T id="domains.advanced" />,
		summary: <T id="section.advanced.summary" />,
		fields: [],
		badge: (values) => customized(advancedChanges(values)),
		content: <AdvancedTab />,
	},
];

interface ShowProps {
	hostId: number | "new";
	clone: boolean;
}

const ProxyHostDialog = EasyModal.create(({ hostId, clone, remove }: ShowProps & InnerModalProps) => {
	// Nothing is kept after closing. Otherwise a host saved with "request a new certificate" would
	// reopen with that still chosen, and the next save would request another one.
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
