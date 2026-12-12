import type { Setting } from "src/api/backend";

export const DEFAULT_SITE = "default-site";

/** What nginx shows for a host name it doesn't know, in the order the original lists them. */
export const defaultSiteChoices = ["congratulations", "404", "444", "redirect", "html"] as const;
export type DefaultSiteChoice = (typeof defaultSiteChoices)[number];

export interface DefaultSiteValues {
	value: DefaultSiteChoice;
	redirect: string;
	html: string;
}

export const toFormValues = (setting?: Setting): DefaultSiteValues => ({
	value: (setting?.value as DefaultSiteChoice) || "congratulations",
	redirect: setting?.meta?.redirect || "",
	html: setting?.meta?.html || "",
});

/** As in the original, the redirect address and the HTML are both kept, whichever choice is saved. */
export const toPayload = ({ value, redirect, html }: DefaultSiteValues): Setting => ({
	id: DEFAULT_SITE,
	value,
	meta: { redirect, html },
});
