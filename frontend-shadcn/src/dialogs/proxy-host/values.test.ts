import { advancedChanges, tlsChanges } from "src/components/form/cardChanges";
import { describe, expect, it } from "vitest";
import { optionChanges, toFormValues } from "./values";

const fresh = toFormValues({});

describe("card badges count what differs from a new host", () => {
	it("a new host uses the defaults everywhere", () => {
		expect([tlsChanges(fresh), optionChanges(fresh), advancedChanges(fresh)]).toEqual([0, 0, 0]);
	});

	it("TLS counts the certificate, each switch and the mTLS choices", () => {
		const host = toFormValues({
			certificateId: 3,
			sslForced: true,
			hstsEnabled: true,
			meta: { npmplusMtlsCertificateId: 4, npmplusMtlsVerifyClientOptional: true },
		});
		expect(tlsChanges(host)).toBe(5);
	});

	it("options count each switch, X-Frame-Options, auth and the location config", () => {
		const host = toFormValues({
			npmplusNoindex: true,
			npmplusXFrameOptions: "DENY",
			npmplusAuthRequest: "authelia",
			npmplusLocationConfig: "proxy_read_timeout 1h;",
		});
		expect(optionChanges(host)).toBe(4);
	});

	it("the switches NPMplus always turns on don't count", () => {
		expect(optionChanges({ ...fresh, allowWebsocketUpgrade: true, http2Support: true })).toBe(0);
	});

	it("advanced counts a non-blank nginx config", () => {
		expect(advancedChanges({ ...fresh, advancedConfig: "  \n" })).toBe(0);
		expect(advancedChanges({ ...fresh, advancedConfig: "client_max_body_size 1g;" })).toBe(1);
	});
});
