import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { useFormikContext } from "formik";
import { CertificateFields } from "src/components/form/CertificateFields";
import { CodeField } from "src/components/form/CodeField";
import { type FormCardDef, FormDialog } from "src/dialogs/FormDialog";
import { useSetStream, useStream } from "src/hooks";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { STREAMS } from "src/modules/Permissions";
import { DetailsFields } from "./DetailsFields";
import { type StreamValues, tlsChanges, toFormValues, toPayload } from "./values";

/** A certificate needs TCP, so the Reference greys out its tab while UDP is on. */
function TlsFields() {
	const { values } = useFormikContext<StreamValues>();
	return <CertificateFields http={false} disabled={values.udpForwarding} />;
}

const cards: FormCardDef<StreamValues>[] = [
	{
		id: "tls",
		title: <T id="column.ssl" />,
		summary: <T id="section.stream-tls.summary" />,
		fields: [],
		changes: tlsChanges,
		content: <TlsFields />,
	},
	{
		id: "advanced",
		title: <T id="domains.advanced" />,
		summary: <T id="section.advanced.summary" />,
		fields: [],
		changes: (values) => (values.npmplusAdvancedConfig.trim() ? 1 : 0),
		content: <CodeField name="npmplusAdvancedConfig" label={<T id="nginx-config.label" />} minHeight={200} />,
	},
];

const StreamDialog = EasyModal.create(({ streamId, remove }: { streamId: number | "new" } & InnerModalProps) => {
	const { data, error } = useStream(streamId, { gcTime: 0 });
	const { mutateAsync: setStream } = useSetStream();
	const savedId = streamId === "new" ? undefined : streamId;

	const save = async (values: StreamValues) => {
		await setStream(toPayload(values, savedId));
		showObjectSuccess("stream", "saved");
	};

	return (
		<FormDialog
			title={<T id={savedId ? "object.edit" : "object.add"} tData={{ object: "stream" }} />}
			section={STREAMS}
			main={<DetailsFields />}
			cards={cards}
			foldCards
			initialValues={data && toFormValues(data)}
			loadError={error}
			onSubmit={save}
			remove={remove}
		/>
	);
});

export const showStreamDialog = (streamId: number | "new"): void => {
	EasyModal.show(StreamDialog, { streamId });
};
