import type { RedirectionHost } from "src/api/backend";
import { tidyDirectory } from "src/hooks";

export const KEEP_SCHEME = "$scheme";

/** The fields the Reference's popup sends, and nothing else. */
export type RedirectionHostValues = Pick<
	RedirectionHost,
	| "domainNames"
	| "forwardDomainName"
	| "forwardScheme"
	| "preservePath"
	| "blockExploits"
	| "certificateId"
	| "sslForced"
	| "http2Support"
	| "npmplusHttp3Support"
	| "hstsEnabled"
	| "hstsSubdomains"
	| "advancedConfig"
	| "meta"
> & { forwardHttpCode: string };

export function toFormValues(host: Partial<RedirectionHost>): RedirectionHostValues {
	return {
		domainNames: host.domainNames || [],
		forwardDomainName: host.forwardDomainName || "",
		// The Reference starts at "auto", which nginx writes as auto://. NPMplus migrated stored "auto" rows to keep.
		forwardScheme: !host.forwardScheme || host.forwardScheme === "auto" ? KEEP_SCHEME : host.forwardScheme,
		forwardHttpCode: String(host.forwardHttpCode || 301),
		preservePath: host.preservePath || false,
		// Hidden in the Reference, and sent as it was saved.
		blockExploits: host.blockExploits || false,
		certificateId: host.certificateId || 0,
		sslForced: host.sslForced || false,
		// The Reference always sends true.
		http2Support: true,
		npmplusHttp3Support: host.npmplusHttp3Support || false,
		hstsEnabled: host.hstsEnabled || false,
		hstsSubdomains: host.hstsSubdomains || false,
		advancedConfig: host.advancedConfig || "",
		meta: host.meta || {},
	};
}

export const toPayload = (values: RedirectionHostValues, id: number | undefined): RedirectionHost =>
	({
		...values,
		id,
		forwardHttpCode: Number(values.forwardHttpCode),
		meta: tidyDirectory(values.meta),
	}) as RedirectionHost;
