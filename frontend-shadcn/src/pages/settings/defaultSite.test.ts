import { describe, expect, it } from "vitest";
import { toFormValues, toPayload } from "./defaultSite";

describe("default site values", () => {
	it("starts on the congratulations page with empty boxes when nothing is saved", () => {
		expect(toFormValues()).toEqual({ value: "congratulations", redirect: "", html: "" });
		expect(toFormValues({ id: "default-site", value: "" })).toEqual({
			value: "congratulations",
			redirect: "",
			html: "",
		});
	});

	it("reads the saved choice, address and HTML", () => {
		expect(
			toFormValues({
				id: "default-site",
				value: "redirect",
				meta: { redirect: "https://www.example.com", html: "<p>hi</p>" },
			}),
		).toEqual({ value: "redirect", redirect: "https://www.example.com", html: "<p>hi</p>" });
	});

	it("saves the choice with both the address and the HTML, as the original does", () => {
		expect(toPayload({ value: "404", redirect: "https://www.example.com", html: "<p>hi</p>" })).toEqual({
			id: "default-site",
			value: "404",
			meta: { redirect: "https://www.example.com", html: "<p>hi</p>" },
		});
	});
});
