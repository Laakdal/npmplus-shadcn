import { CertificateFields } from "src/components/form/CertificateFields";
import { advancedChanges, tlsChanges } from "src/components/form/cardChanges";
import type { FormCardDef } from "src/dialogs/FormDialog";
import { T } from "src/locale";
import { AdvancedTab } from "./AdvancedTab";

export const tlsCard: FormCardDef<Parameters<typeof tlsChanges>[0]> = {
	id: "tls",
	title: <T id="column.ssl" />,
	summary: <T id="section.tls.summary" />,
	fields: ["meta.propagationSeconds"],
	changes: tlsChanges,
	content: <CertificateFields />,
};

export const advancedCard: FormCardDef<Parameters<typeof advancedChanges>[0]> = {
	id: "advanced",
	title: <T id="domains.advanced" />,
	summary: <T id="section.advanced.summary" />,
	fields: [],
	changes: advancedChanges,
	content: <AdvancedTab />,
};
