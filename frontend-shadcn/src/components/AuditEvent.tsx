import {
	type Icon,
	IconArrowsCross,
	IconBolt,
	IconBoltOff,
	IconDisc,
	IconLock,
	IconShield,
	IconUser,
} from "@tabler/icons-react";
import { cn } from "cn";
import type { AuditLog } from "src/api/backend";
import { intl } from "src/locale";

const icons: Record<string, Icon> = {
	user: IconUser,
	"proxy-host": IconBolt,
	"redirection-host": IconArrowsCross,
	"dead-host": IconBoltOff,
	stream: IconDisc,
	"access-list": IconLock,
	certificate: IconShield,
};

/** What the event was about, as the Reference names it. */
export const eventSubject = ({ objectType, meta }: AuditLog): string => {
	switch (objectType) {
		case "access-list":
		case "user":
			return meta?.name;
		case "proxy-host":
		case "redirection-host":
		case "dead-host":
			return meta?.domainNames?.join(", ") || "N/A";
		case "stream":
			return meta?.incomingPort || "N/A";
		case "certificate":
			return meta?.domainNames?.join(", ") || meta?.niceName || "N/A";
		default:
			return `UNKNOWN EVENT TYPE: ${objectType}`;
	}
};

export const eventTitle = ({ action, objectType }: AuditLog): string =>
	intl.formatMessage(
		{ id: `object.event.${action}` },
		{ object: intl.formatMessage({ id: objectType, defaultMessage: objectType }) },
	);

export function AuditEvent({ event }: { event: AuditLog }) {
	const EventIcon = icons[event.objectType];
	return (
		<span className="flex flex-wrap items-center gap-x-2 gap-y-1 whitespace-normal">
			<span className="inline-flex items-center gap-1.5 font-medium">
				{EventIcon && (
					<EventIcon
						aria-hidden
						className={cn(
							"size-4",
							{ created: "text-green-500", deleted: "text-destructive" }[event.action] ?? "text-blue-500",
						)}
					/>
				)}
				{eventTitle(event)}
			</span>
			<span className="break-all text-muted-foreground">{eventSubject(event)}</span>
		</span>
	);
}
