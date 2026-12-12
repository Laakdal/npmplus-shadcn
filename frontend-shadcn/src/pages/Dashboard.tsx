import { type Icon, IconArrowsCross, IconBolt, IconBoltOff, IconDisc } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { HasPermission } from "src/components/HasPermission";
import { PageHeader } from "src/components/layout/PageHeader";
import { useHostReport } from "src/hooks";
import { intl, T } from "src/locale";
import { DEAD_HOSTS, PROXY_HOSTS, REDIRECTION_HOSTS, type Section, STREAMS, VIEW } from "src/modules/Permissions";

interface CountCard {
	section: Section;
	to: string;
	icon: Icon;
	/** The icon colour the original gives each kind */
	tint: string;
	/** Locale key for the kind, such as "proxy-hosts", and the one that takes the count */
	label: string;
	countKey: string;
	/** Field of the hosts report */
	report: string;
}

const countCards: CountCard[] = [
	{
		section: PROXY_HOSTS,
		to: "/nginx/proxy",
		icon: IconBolt,
		tint: "text-green-500",
		label: "proxy-hosts",
		countKey: "proxy-hosts.count",
		report: "proxy",
	},
	{
		section: REDIRECTION_HOSTS,
		to: "/nginx/redirection",
		icon: IconArrowsCross,
		tint: "text-yellow-500",
		label: "redirection-hosts",
		countKey: "redirection-hosts.count",
		report: "redirection",
	},
	{
		section: STREAMS,
		to: "/nginx/stream",
		icon: IconDisc,
		tint: "text-blue-500",
		label: "streams",
		countKey: "streams.count",
		report: "stream",
	},
	{
		section: DEAD_HOSTS,
		to: "/nginx/404",
		icon: IconBoltOff,
		tint: "text-red-500",
		label: "dead-hosts",
		countKey: "dead-hosts.count",
		report: "dead",
	},
];

function CountLink({ card, count }: { card: CountCard; count?: number }) {
	const CardIcon = card.icon;
	return (
		<Link
			to={card.to}
			aria-label={count === undefined ? undefined : intl.formatMessage({ id: card.countKey }, { count })}
			className="group block overflow-hidden rounded-lg border shadow-xs outline-none transition-colors hover:border-field-focus focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<span className="flex items-center gap-2 px-4 py-2 text-sm/[21px] text-muted-foreground">
				<CardIcon aria-hidden className={`size-4 ${card.tint}`} />
				<T id={card.label} />
			</span>
			<span className="block rounded-t-lg bg-card px-4 py-4 text-3xl font-semibold tabular-nums ring-1 ring-border">
				{count ?? "—"}
			</span>
		</Link>
	);
}

export default function Dashboard() {
	const { data: report } = useHostReport();
	return (
		<>
			<PageHeader title={<T id="dashboard" />} description={<T id="dashboard.description" />} />
			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{countCards.map((card) => (
					<HasPermission key={card.to} section={card.section} permission={VIEW} hideError>
						<CountLink card={card} count={report?.[card.report]} />
					</HasPermission>
				))}
			</div>
		</>
	);
}
