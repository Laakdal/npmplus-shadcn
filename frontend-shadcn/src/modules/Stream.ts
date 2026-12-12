import type { Stream } from "src/api/backend";
import { intl } from "src/locale";

export const streamDestination = ({ forwardingHost, forwardingPort }: Stream) =>
	`${forwardingHost}${forwardingPort ? `:${forwardingPort}` : ""}`;

/** Streams have no domains, so the incoming port and description name them. */
export const streamName = (stream: Stream) =>
	[`${intl.formatMessage({ id: "stream.incoming-port" })} ${stream.incomingPort}`, stream.npmplusDescription]
		.filter(Boolean)
		.join(" · ");
