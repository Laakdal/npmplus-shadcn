import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { CertificateFields } from "src/components/form/CertificateFields";
import { FormDialog, type FormTab } from "src/dialogs/FormDialog";
import { AdvancedLabel, AdvancedTab } from "src/dialogs/proxy-host/AdvancedTab";
import { useRedirectionHost, useSetRedirectionHost } from "src/hooks";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { REDIRECTION_HOSTS } from "src/modules/Permissions";
import { DetailsTab } from "./DetailsTab";
import { type RedirectionHostValues, toFormValues, toPayload } from "./values";

const tabs: FormTab[] = [
	{
		id: "details",
		label: <T id="column.details" />,
		fields: ["domainNames", "forwardDomainName"],
		content: <DetailsTab />,
	},
	{
		id: "tls",
		label: <T id="column.ssl" />,
		fields: ["meta.propagationSeconds"],
		content: <CertificateFields />,
	},
	{ id: "advanced", label: <AdvancedLabel />, fields: [], content: <AdvancedTab /> },
];

const RedirectionHostDialog = EasyModal.create(({ hostId, remove }: { hostId: number | "new" } & InnerModalProps) => {
	// Nothing is kept after closing, for the same reason as in the proxy host popup: a requested certificate.
	const { data, error } = useRedirectionHost(hostId, { gcTime: 0 });
	const { mutateAsync: setRedirectionHost } = useSetRedirectionHost();
	const savedId = hostId === "new" ? undefined : hostId;

	const save = async (values: RedirectionHostValues) => {
		await setRedirectionHost(toPayload(values, savedId));
		showObjectSuccess("redirection-host", "saved");
	};

	return (
		<FormDialog
			title={<T id={savedId ? "object.edit" : "object.add"} tData={{ object: "redirection-host" }} />}
			section={REDIRECTION_HOSTS}
			tabs={tabs}
			initialValues={data && toFormValues(data)}
			loadError={error}
			onSubmit={save}
			remove={remove}
		/>
	);
});

export const showRedirectionHostDialog = (hostId: number | "new"): void => {
	EasyModal.show(RedirectionHostDialog, { hostId });
};
