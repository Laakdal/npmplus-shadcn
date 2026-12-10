import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { CertificateFields } from "src/components/form/CertificateFields";
import { FormDialog, type FormTab } from "src/dialogs/FormDialog";
import { useProxyHost, useSetProxyHost } from "src/hooks";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { PROXY_HOSTS } from "src/modules/Permissions";
import { AdvancedLabel, AdvancedTab } from "./AdvancedTab";
import { DetailsTab } from "./DetailsTab";
import { LocationsLabel, LocationsTab } from "./LocationsTab";
import { type ProxyHostValues, toFormValues, toPayload } from "./values";

const tabs: FormTab[] = [
	{
		id: "details",
		label: <T id="column.details" />,
		fields: ["domainNames", "forwardHost", "forwardPort", "npmplusAuthRequestUpstream"],
		content: <DetailsTab />,
	},
	{ id: "locations", label: <LocationsLabel />, fields: ["locations"], content: <LocationsTab /> },
	{
		id: "tls",
		label: <T id="column.ssl" />,
		fields: ["meta.propagationSeconds"],
		content: <CertificateFields />,
	},
	{ id: "advanced", label: <AdvancedLabel />, fields: [], content: <AdvancedTab /> },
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
			tabs={tabs}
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
