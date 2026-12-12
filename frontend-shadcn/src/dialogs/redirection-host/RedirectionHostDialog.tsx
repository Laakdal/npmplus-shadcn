import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { type FormCardDef, FormDialog } from "src/dialogs/FormDialog";
import { advancedCard, tlsCard } from "src/dialogs/host/cards";
import { useRedirectionHost, useSetRedirectionHost } from "src/hooks";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { REDIRECTION_HOSTS } from "src/modules/Permissions";
import { DetailsTab } from "./DetailsTab";
import { type RedirectionHostValues, toFormValues, toPayload } from "./values";

const cards: FormCardDef<RedirectionHostValues>[] = [tlsCard, advancedCard];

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
			foldCards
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
