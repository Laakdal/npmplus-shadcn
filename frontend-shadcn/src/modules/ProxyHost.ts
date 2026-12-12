import type { ProxyHost } from "src/api/backend";

export const destination = (host: ProxyHost) =>
	`${host.forwardScheme}://${host.forwardHost}${host.forwardPort ? `:${host.forwardPort}` : ""}`;
