import { IconAlertTriangle } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { type Certificate, createCertificate, uploadCertificate, validateCertificate } from "src/api/backend";
import { FileField } from "src/components/form/FileField";
import { TextField } from "src/components/form/TextField";
import { FormDialog } from "src/dialogs/FormDialog";
import { showObjectSuccess } from "src/lib/notify";
import { T } from "src/locale";
import { CERTIFICATES } from "src/modules/Permissions";
import { validateString } from "src/modules/Validations";

interface Values {
	niceName: string;
	certificate: File | null;
	certificateKey: File | null;
	intermediateCertificate: File | null;
}

interface Props {
	cert?: Certificate;
	provider: "other" | "mtls";
}

/** Uploads a certificate made elsewhere, or a CA for mTLS client checks. Editing replaces the files, not the name. */
const CustomCertificateDialog = EasyModal.create(({ cert, provider, remove }: Props & InnerModalProps) => {
	const queryClient = useQueryClient();
	const isMtls = (cert?.provider ?? provider) === "mtls";

	const save = async ({ niceName, certificate, certificateKey, intermediateCertificate }: Values) => {
		const files = new FormData();
		files.append("certificate", certificate as File);
		if (!isMtls) files.append("certificate_key", certificateKey as File);
		if (intermediateCertificate !== null) files.append("intermediate_certificate", intermediateCertificate);
		try {
			await validateCertificate(files);
			const { id } = cert ?? (await createCertificate({ niceName, provider } as Certificate));
			await uploadCertificate(id, files);
		} finally {
			queryClient.invalidateQueries({ queryKey: ["certificates"] });
		}
		showObjectSuccess("certificate", "saved");
	};

	return (
		<FormDialog<Values>
			title={<T id={cert ? "object.edit" : "object.add"} tData={{ object: "certificates.custom" }} />}
			section={CERTIFICATES}
			initialValues={{
				niceName: cert?.niceName ?? "",
				certificate: null,
				certificateKey: null,
				intermediateCertificate: null,
			}}
			onSubmit={save}
			remove={remove}
			main={
				<>
					<p className="flex items-start gap-2 text-sm text-amber-600 dark:text-amber-400">
						<IconAlertTriangle className="mt-0.5 size-4 shrink-0" />
						<T id="certificates.custom.warning" />
					</p>
					<TextField
						name="niceName"
						label={<T id="column.name" />}
						validate={validateString(1, 255)}
						disabled={Boolean(cert)}
					/>
					<FileField name="certificate" label={<T id="certificate.custom-certificate" />} required />
					{!isMtls && (
						<FileField
							name="certificateKey"
							label={<T id="certificate.custom-certificate-key" />}
							required
						/>
					)}
					<FileField name="intermediateCertificate" label={<T id="certificate.custom-intermediate" />} />
				</>
			}
		/>
	);
});

export const showCustomCertificateDialog = (cert?: Certificate, provider: "other" | "mtls" = "other"): void => {
	EasyModal.show(CustomCertificateDialog, { cert, provider });
};
