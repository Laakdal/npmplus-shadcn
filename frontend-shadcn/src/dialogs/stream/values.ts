import type { Stream } from "src/api/backend";
import { tidyDirectory } from "src/modules/Directory";

/** The fields the Reference's popup sends, and nothing else. NPMplus keeps ports as text, such as "8000-8010". */
export type StreamValues = Pick<
	Stream,
	| "forwardingHost"
	| "tcpForwarding"
	| "udpForwarding"
	| "npmplusProxyProtocolForwarding"
	| "npmplusProxyTls"
	| "certificateId"
	| "npmplusAdvancedConfig"
	| "meta"
> & { incomingPort: string; forwardingPort: string; npmplusDescription: string };

export const toFormValues = (stream: Stream): StreamValues => ({
	incomingPort: String(stream.incomingPort ?? ""),
	forwardingHost: stream.forwardingHost ?? "",
	forwardingPort: String(stream.forwardingPort ?? ""),
	tcpForwarding: stream.tcpForwarding,
	udpForwarding: stream.udpForwarding,
	npmplusProxyProtocolForwarding: stream.npmplusProxyProtocolForwarding,
	npmplusProxyTls: stream.npmplusProxyTls,
	certificateId: stream.certificateId,
	npmplusAdvancedConfig: stream.npmplusAdvancedConfig || "",
	meta: stream.meta || {},
	npmplusDescription: stream.npmplusDescription || "",
});

export const toPayload = (values: StreamValues, id: number | undefined): Stream =>
	({
		...values,
		id,
		meta: tidyDirectory(values.meta),
		forwardingPort: values.forwardingPort || null,
	}) as unknown as Stream;

/** Proxy protocol, TLS to upstream and a certificate need TCP, so the Reference clears them when only UDP is left. */
const tcpOnly = { npmplusProxyProtocolForwarding: false, npmplusProxyTls: false, certificateId: 0 };

export const tcpSwitched = (checked: boolean): Record<string, unknown> =>
	checked ? { tcpForwarding: true } : { tcpForwarding: false, udpForwarding: true, ...tcpOnly };

export const udpSwitched = (checked: boolean): Record<string, unknown> =>
	checked
		? {
				udpForwarding: true,
				...tcpOnly,
				"meta.npmplusMtlsCertificateId": 0,
				"meta.npmplusMtlsVerifyClientOptional": false,
			}
		: { udpForwarding: false, tcpForwarding: true };

export const tlsChanges = ({ certificateId, meta }: StreamValues): number =>
	[certificateId, meta.npmplusMtlsCertificateId, meta.npmplusMtlsVerifyClientOptional].filter(Boolean).length;
