import { IconAlertTriangle } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import EasyModal, { type InnerModalProps } from "ez-modal-react";
import { useFormikContext } from "formik";
import { useState } from "react";
import { type Certificate, createCertificate, testHttpCertificate } from "src/api/backend";
import { DnsProviderFields } from "src/components/form/DnsProviderFields";
import { DomainNamesField } from "src/components/form/DomainNamesField";
import { SwitchField } from "src/components/form/SwitchField";
import { Button } from "src/components/ui/button";
import { Spinner } from "src/components/ui/spinner";
import { FormDialog } from "src/dialogs/FormDialog";
import { showError, showObjectSuccess } from "src/lib/notify";
import { intl, T } from "src/locale";
import { CERTIFICATES } from "src/modules/Permissions";
import { type Reachability, ReachabilityResults } from "./ReachabilityResults";

interface Values {
	domainNames: string[];
	provider: "letsencrypt";
	meta: Record<string, unknown>;
}

/** Results stay only while the domains are the ones tested, as in the original. */
function TestedResults({ tested }: { tested: { domains: string; results: Reachability } }) {
	const { values } = useFormikContext<Values>();
	return values.domainNames.join() === tested.domains && <ReachabilityResults results={tested.results} />;
}

/** Let's Encrypt by HTTP, which NPMplus checks through port 80, or by a DNS provider's API. */
const LetsEncryptDialog = EasyModal.create(({ dns, remove }: { dns: boolean } & InnerModalProps) => {
	const queryClient = useQueryClient();
	const [tested, setTested] = useState<{ domains: string; results: Reachability }>();
	const [testing, setTesting] = useState(false);
	const initialValues: Values = {
		domainNames: [],
		provider: "letsencrypt",
		meta: dns ? { dnsChallenge: true, reuseKey: false } : { reuseKey: false },
	};

	const save = async (values: Values) => {
		try {
			await createCertificate(values as unknown as Certificate);
		} finally {
			queryClient.invalidateQueries({ queryKey: ["certificates"] });
		}
		showObjectSuccess("certificate", "saved");
	};

	const test = async (domains: string[]) => {
		setTesting(true);
		setTested(undefined);
		try {
			setTested({ domains: domains.join(), results: await testHttpCertificate(domains) });
		} catch (err) {
			showError(intl.formatMessage({ id: err instanceof Error ? err.message : String(err) }));
		} finally {
			setTesting(false);
		}
	};

	return (
		<FormDialog
			title={<T id="object.add" tData={{ object: dns ? "lets-encrypt-via-dns" : "lets-encrypt-via-http" }} />}
			section={CERTIFICATES}
			initialValues={initialValues}
			onSubmit={save}
			remove={remove}
			main={
				<>
					{!dns && (
						<p className="flex items-start gap-2 text-sm text-amber-600 dark:text-amber-400">
							<IconAlertTriangle className="mt-0.5 size-4 shrink-0" />
							<T id="certificates.http.warning" />
						</p>
					)}
					<DomainNamesField name="domainNames" label={<T id="domain-names" />} allowWildcards={dns} />
					{dns && <DnsProviderFields />}
					<SwitchField name="meta.reuseKey" label={<T id="domains.reuse-key" />} />
					{tested && <TestedResults tested={tested} />}
				</>
			}
			extraActions={
				dns
					? undefined
					: (formik) => (
							<Button
								type="button"
								variant="outline"
								disabled={formik.isSubmitting || testing || formik.values.domainNames.length === 0}
								onClick={() => test(formik.values.domainNames)}
							>
								{testing && <Spinner />}
								<T id="test" />
							</Button>
						)
			}
		/>
	);
});

export const showLetsEncryptDialog = (dns = false): void => {
	EasyModal.show(LetsEncryptDialog, { dns });
};
