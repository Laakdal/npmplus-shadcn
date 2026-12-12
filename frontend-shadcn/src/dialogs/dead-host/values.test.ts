import type { DeadHost } from "src/api/backend";
import { describe, expect, it } from "vitest";
import { toFormValues, toPayload } from "./values";

const saved: DeadHost = {
	id: 7,
	createdOn: "2026-12-01 10:00:00",
	modifiedOn: "2026-12-01 10:00:00",
	ownerUserId: 1,
	enabled: true,
	domainNames: ["gone.example.com"],
	certificateId: 3,
	sslForced: true,
	advancedConfig: "return 410;",
	meta: { directory: "Old", nginxOnline: true },
	http2Support: false,
	npmplusHttp3Support: true,
	hstsEnabled: true,
	hstsSubdomains: false,
};

describe("404 host values", () => {
	it("hold the nine fields the original's popup sends, and nothing else", () => {
		expect(toFormValues(saved)).toEqual({
			domainNames: ["gone.example.com"],
			certificateId: 3,
			sslForced: true,
			advancedConfig: "return 410;",
			http2Support: false,
			npmplusHttp3Support: true,
			hstsEnabled: true,
			hstsSubdomains: false,
			meta: { directory: "Old", nginxOnline: true },
		});
	});

	it("keep HTTP/2 as it was saved, because the original's 404 popup doesn't force it on", () => {
		expect(toFormValues({ ...saved, http2Support: false }).http2Support).toBe(false);
		expect(toFormValues({ ...saved, http2Support: true }).http2Support).toBe(true);
	});

	it("send the id and trim the group, leaving an empty group out", () => {
		const payload = toPayload({ ...toFormValues(saved), meta: { directory: "  Old  " } }, 7);
		expect(payload).toMatchObject({ id: 7, meta: { directory: "Old" } });
		expect(toPayload({ ...toFormValues(saved), meta: { directory: "   " } }, 7).meta).toEqual({});
	});

	it("send no id for a new host", () => {
		expect(toPayload(toFormValues(saved), undefined).id).toBeUndefined();
	});
});
