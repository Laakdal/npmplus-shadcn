import type { ProxyHost, ProxyLocation } from "src/api/backend";

/** The options whose values affect each other. Proxy hosts and custom locations share them. */
export type RuleFields = Pick<
	ProxyLocation,
	| "forwardScheme"
	| "forwardHost"
	| "npmplusCrowdsecAppsec"
	| "npmplusProxyRequestBuffering"
	| "npmplusProxyResponseBuffering"
	| "npmplusDisableUriSanitisation"
	| "npmplusSpoofHostHeader"
	| "npmplusUpstreamCompression"
	| "npmplusFancyindex"
>;

export type ProxyHostValues = Omit<
	ProxyHost,
	| "id"
	| "createdOn"
	| "modifiedOn"
	| "ownerUserId"
	| "enabled"
	| "owner"
	| "accessLists"
	| "certificate"
	| "forwardPort"
	| "locations"
> & { forwardPort: number | string; locations: ProxyLocation[] };

const isHttp = (scheme: string) => ["http", "https"].includes(scheme);

const canDisableUriSanitisation = (scheme: string, host: string) => isHttp(scheme) && !host.includes("/");

export function toFormValues(host: Partial<ProxyHost>): ProxyHostValues {
	const forwardScheme = host.forwardScheme || "http";
	const forwardHost = host.forwardHost || "";
	return {
		domainNames: host.domainNames || [],
		forwardScheme,
		forwardHost,
		forwardPort: host.forwardPort || "",
		npmplusAccessListIds: host.npmplusAccessListIds || [],
		npmplusAccessListType: host.npmplusAccessListType || "public",
		cachingEnabled: host.cachingEnabled || false,
		blockExploits: host.blockExploits || false,
		// NPMplus always turns these two on, whatever was saved.
		allowWebsocketUpgrade: true,
		http2Support: true,
		locations: host.locations || [],
		certificateId: host.certificateId || 0,
		sslForced: host.sslForced || false,
		npmplusHttp3Support: host.npmplusHttp3Support || false,
		hstsEnabled: host.hstsEnabled || false,
		hstsSubdomains: host.hstsSubdomains || false,
		trustForwardedProto: host.trustForwardedProto || false,
		advancedConfig: host.advancedConfig || "",
		npmplusLocationConfig: host.npmplusLocationConfig || "",
		meta: host.meta || {},
		npmplusNoindex: host.npmplusNoindex || false,
		npmplusCrowdsecAppsec: host.npmplusCrowdsecAppsec || false,
		npmplusProxyResponseBuffering: host.npmplusProxyResponseBuffering || false,
		npmplusProxyRequestBuffering: host.npmplusProxyRequestBuffering || false,
		npmplusDisableUriSanitisation:
			(host.npmplusDisableUriSanitisation || false) && canDisableUriSanitisation(forwardScheme, forwardHost),
		npmplusSpoofHostHeader: host.npmplusSpoofHostHeader || false,
		npmplusUpstreamCompression: host.npmplusUpstreamCompression || false,
		npmplusFancyindex: host.npmplusFancyindex || false,
		npmplusXFrameOptions: host.npmplusXFrameOptions || "SAMEORIGIN",
		npmplusAuthRequest: host.npmplusAuthRequest || "none",
		npmplusAuthRequestUpstream: host.npmplusAuthRequestUpstream || "",
	};
}

/** `id` is undefined for a new host or a clone. */
export function toPayload(values: ProxyHostValues, id: number | undefined): ProxyHost {
	const { directory, ...meta } = values.meta;
	const trimmed = typeof directory === "string" ? directory.trim() : "";
	return {
		...values,
		id,
		meta: trimmed ? { ...meta, directory: trimmed } : meta,
		npmplusAccessListIds: values.npmplusAccessListType === "public" ? [] : values.npmplusAccessListIds,
		locations: values.locations.map((location) =>
			location.npmplusAccessListType === "custom" ? location : { ...location, npmplusAccessListIds: [] },
		),
		forwardPort: values.forwardPort || null,
	} as ProxyHost;
}

/** Sets one field, plus the options that can't stay as they are because of it. */
export function applyRules<T extends RuleFields>(values: T, field: string, value: unknown): T {
	const next = { ...values, [field]: value };
	if (field === "npmplusCrowdsecAppsec" && !value) {
		next.npmplusProxyRequestBuffering = false;
	}
	if (field === "npmplusProxyRequestBuffering" && value) {
		next.npmplusCrowdsecAppsec = true;
	}
	if (field === "forwardHost" && next.forwardHost.includes("/")) {
		next.npmplusDisableUriSanitisation = false;
	}
	if (field === "forwardScheme" && value !== "empty") {
		if (!isHttp(next.forwardScheme)) {
			next.npmplusProxyRequestBuffering = false;
			next.npmplusProxyResponseBuffering = false;
			next.npmplusDisableUriSanitisation = false;
		}
		if (value === "path") {
			next.npmplusUpstreamCompression = false;
			next.npmplusSpoofHostHeader = false;
		} else {
			next.npmplusFancyindex = false;
		}
	}
	return next;
}

export function isDisabled({ forwardScheme, forwardHost }: RuleFields, field: string): boolean {
	switch (field) {
		case "npmplusProxyRequestBuffering":
		case "npmplusProxyResponseBuffering":
			return !isHttp(forwardScheme);
		case "npmplusDisableUriSanitisation":
			return !canDisableUriSanitisation(forwardScheme, forwardHost || "");
		case "npmplusUpstreamCompression":
		case "npmplusSpoofHostHeader":
			return ["path", "empty"].includes(forwardScheme);
		case "npmplusFancyindex":
			return forwardScheme !== "path";
		default:
			return false;
	}
}

const defaults = toFormValues({});
const moreOptions = [
	"npmplusNoindex",
	"npmplusCrowdsecAppsec",
	"npmplusProxyRequestBuffering",
	"npmplusProxyResponseBuffering",
	"npmplusUpstreamCompression",
	"npmplusDisableUriSanitisation",
	"npmplusSpoofHostHeader",
	"npmplusFancyindex",
	"npmplusXFrameOptions",
	"npmplusAuthRequest",
	"npmplusAuthRequestUpstream",
	"npmplusLocationConfig",
] as const;

export const usesMoreOptions = (values: ProxyHostValues): boolean =>
	moreOptions.some((field) => values[field] !== defaults[field]);
