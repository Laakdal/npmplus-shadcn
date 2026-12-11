import { describe, expect, it } from "vitest";
import { domainParts } from "./DomainParts";

describe("domainParts", () => {
	it("splits a subdomain from its main domain", () => {
		expect(domainParts("app.example.com")).toEqual(["app", ".example.com"]);
		expect(domainParts("a.b.example.com")).toEqual(["a.b", ".example.com"]);
	});

	it("keeps a main domain whole", () => {
		expect(domainParts("example.com")).toEqual(["example.com", ""]);
	});

	it("counts two-part endings such as co.uk as part of the main domain", () => {
		expect(domainParts("app.example.co.uk")).toEqual(["app", ".example.co.uk"]);
		expect(domainParts("example.co.uk")).toEqual(["example.co.uk", ""]);
	});

	it("splits wildcards like any subdomain", () => {
		expect(domainParts("*.example.com")).toEqual(["*", ".example.com"]);
	});

	it("leaves addresses whole", () => {
		expect(domainParts("10.0.0.5")).toEqual(["10.0.0.5", ""]);
	});
});
