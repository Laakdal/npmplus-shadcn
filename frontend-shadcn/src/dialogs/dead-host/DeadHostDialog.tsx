import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { CertificateFields } from "src/components/form/CertificateFields";
import { advancedChanges, tlsChanges } from "src/components/form/cardChanges";
import { customized, type FormCardDef, FormDialog } from "src/dialogs/FormDialog";
import { AdvancedTab } from "src/dialogs/proxy-host/AdvancedTab";
import { useDeadHost, useSetDeadHost } from "src/hooks";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { DEAD_HOSTS } from "src/modules/Permissions";
import { DetailsFields } from "./DetailsFields";
import { type DeadHostValues, toFormValues, toPayload } from "./values";

const cards: FormCardDef<DeadHostValues>[] = [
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

const DeadHostDialog = EasyModal.create(({ hostId, remove }: { hostId: number | "new" } & InnerModalProps) => {
	// Nothing is kept after closing, for the same reason as in the proxy host popup: a requested certificate.
	const { data, error } = useDeadHost(hostId, { gcTime: 0 });
	const { mutateAsync: setDeadHost } = useSetDeadHost();
	const savedId = hostId === "new" ? undefined : hostId;

	const save = async (values: DeadHostValues) => {
		await setDeadHost(toPayload(values, savedId));
		showObjectSuccess("dead-host", "saved");
	};

	return (
		<FormDialog
			title={<T id={savedId ? "object.edit" : "object.add"} tData={{ object: "dead-host" }} />}
			section={DEAD_HOSTS}
			main={<DetailsFields />}
			cards={cards}
			initialValues={data && toFormValues(data)}
			loadError={error}
			onSubmit={save}
			remove={remove}
		/>
	);
});

export const showDeadHostDialog = (hostId: number | "new"): void => {
	EasyModal.show(DeadHostDialog, { hostId });
};
