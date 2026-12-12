import type { Stream } from "src/api/backend";
import { describe, expect, it } from "vitest";
import { tcpSwitched, tlsChanges, toFormValues, toPayload, udpSwitched } from "./values";

const saved = {
	id: 4,
	createdOn: "2026-12-01 10:00:00",
	modifiedOn: "2026-12-01 10:00:00",
	ownerUserId: 1,
	enabled: true,
	incomingPort: "9000",
	forwardingHost: "10.0.0.7",
	forwardingPort: "9001",
	tcpForwarding: true,
	udpForwarding: false,
	npmplusProxyProtocolForwarding: true,
	npmplusProxyTls: false,
	certificateId: 3,
	npmplusAdvancedConfig: "proxy_timeout 1m;",
	meta: { directory: "Games", nginxOnline: true },
	npmplusDescription: "Game server",
} as unknown as Stream;

const fresh = {
	id: 0,
	tcpForwarding: true,
	udpForwarding: false,
	npmplusProxyProtocolForwarding: false,
	npmplusProxyTls: false,
	npmplusAdvancedConfig: "",
	meta: {},
	enabled: true,
	certificateId: 0,
	npmplusDescription: "",
} as unknown as Stream;

describe("stream values", () => {
	it("hold the eleven fields the original's popup sends, and nothing else", () => {
		expect(toFormValues(saved)).toEqual({
			incomingPort: "9000",
			forwardingHost: "10.0.0.7",
			forwardingPort: "9001",
			tcpForwarding: true,
			udpForwarding: false,
			npmplusProxyProtocolForwarding: true,
			npmplusProxyTls: false,
			certificateId: 3,
			npmplusAdvancedConfig: "proxy_timeout 1m;",
			meta: { directory: "Games", nginxOnline: true },
			npmplusDescription: "Game server",
		});
	});

	it("start a new stream with empty port and host boxes", () => {
		expect(toFormValues(fresh)).toMatchObject({ incomingPort: "", forwardingHost: "", forwardingPort: "" });
	});

	it("send an empty forwarding port as null, the id, and the group trimmed", () => {
		const payload = toPayload({ ...toFormValues(saved), forwardingPort: "", meta: { directory: " Games " } }, 4);
		expect(payload).toMatchObject({ id: 4, forwardingPort: null, meta: { directory: "Games" } });
		expect(toPayload({ ...toFormValues(saved), meta: { directory: "  " } }, undefined)).toMatchObject({
			id: undefined,
			meta: {},
		});
	});

	it("TCP off turns UDP on and clears what only TCP can carry, but keeps mTLS, as in the original", () => {
		expect(tcpSwitched(false)).toEqual({
			tcpForwarding: false,
			udpForwarding: true,
			npmplusProxyProtocolForwarding: false,
			npmplusProxyTls: false,
			certificateId: 0,
		});
		expect(tcpSwitched(true)).toEqual({ tcpForwarding: true });
	});

	it("UDP on clears what only TCP can carry, mTLS included; UDP off turns TCP on", () => {
		expect(udpSwitched(true)).toEqual({
			udpForwarding: true,
			npmplusProxyProtocolForwarding: false,
			npmplusProxyTls: false,
			certificateId: 0,
			"meta.npmplusMtlsCertificateId": 0,
			"meta.npmplusMtlsVerifyClientOptional": false,
		});
		expect(udpSwitched(false)).toEqual({ udpForwarding: false, tcpForwarding: true });
	});

	it("count the TLS card's changes from the certificate and mTLS only", () => {
		expect(tlsChanges(toFormValues(fresh))).toBe(0);
		expect(
			tlsChanges({
				...toFormValues(saved),
				meta: { npmplusMtlsCertificateId: 5, npmplusMtlsVerifyClientOptional: true },
			}),
		).toBe(3);
	});
});
