import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { CertificateFields } from "src/components/form/CertificateFields";
import { advancedChanges, tlsChanges } from "src/components/form/cardChanges";
import { customized, type FormCardDef, FormDialog } from "src/dialogs/FormDialog";
import { AdvancedTab } from "src/dialogs/proxy-host/AdvancedTab";
import { useRedirectionHost, useSetRedirectionHost } from "src/hooks";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { REDIRECTION_HOSTS } from "src/modules/Permissions";
import { DetailsTab } from "./DetailsTab";
import { type RedirectionHostValues, toFormValues, toPayload } from "./values";

const cards: FormCardDef<RedirectionHostValues>[] = [
	{
		id: "tls",
		title: <T id="column.ssl" />,
		summary: <T id="section.tls.summary" />,
		fields: ["meta.propagationSeconds"],
		badge: (values) => customized(tlsChanges(values)),
		content: <CertificateFields />,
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

const RedirectionHostDialog = EasyModal.create(({ hostId, remove }: { hostId: number | "new" } & InnerModalProps) => {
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
			main={<DetailsTab />}
			cards={cards}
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
