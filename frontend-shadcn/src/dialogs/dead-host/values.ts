import type { DeadHost } from "src/api/backend";
import { tidyDirectory } from "src/hooks";

/** The fields the Reference's popup sends, and nothing else. */
export type DeadHostValues = Pick<
	DeadHost,
	| "domainNames"
	| "certificateId"
	| "sslForced"
	| "advancedConfig"
	| "http2Support"
	| "npmplusHttp3Support"
	| "hstsEnabled"
	| "hstsSubdomains"
	| "meta"
>;

export const toFormValues = (host: DeadHost): DeadHostValues => ({
	domainNames: host.domainNames,
	certificateId: host.certificateId,
	sslForced: host.sslForced,
	advancedConfig: host.advancedConfig,
	// Unlike the other host popups, the Reference's 404 popup sends this as it was saved.
	http2Support: host.http2Support,
	npmplusHttp3Support: host.npmplusHttp3Support,
	hstsEnabled: host.hstsEnabled,
	hstsSubdomains: host.hstsSubdomains,
	meta: host.meta || {},
});

export const toPayload = (values: DeadHostValues, id: number | undefined): DeadHost =>
	({ ...values, id, meta: tidyDirectory(values.meta) }) as DeadHost;
