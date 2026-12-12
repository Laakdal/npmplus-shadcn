import type { Stream } from "src/api/backend";
import { intl } from "src/locale";

export const streamDestination = ({ forwardingHost, forwardingPort }: Stream) =>
	`${forwardingHost}${forwardingPort ? `:${forwardingPort}` : ""}`;

export const streamName = (stream: Stream) =>
	[`${intl.formatMessage({ id: "stream.incoming-port" })} ${stream.incomingPort}`, stream.npmplusDescription]
		.filter(Boolean)
		.join(" · ");
