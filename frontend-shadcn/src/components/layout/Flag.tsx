import { IconWorld } from "@tabler/icons-react";
import {
	BG,
	CN,
	CZ,
	DE,
	EE,
	ES,
	FR,
	HU,
	ID,
	IE,
	IT,
	JP,
	KR,
	NL,
	NO,
	PL,
	PT,
	RU,
	SK,
	TR,
	US,
	VN,
} from "country-flag-icons/react/3x2";

// Named imports keep the other 200 or so flags out of the bundle.
const flags = { BG, CN, CZ, DE, EE, EN: US, ES, ET: EE, FR, HU, ID, IE, IT, JP, KR, NL, NO, PL, PT, RU, SK, TR, VN };

export function Flag({ countryCode }: { countryCode: string }) {
	const Image = flags[countryCode as keyof typeof flags] ?? IconWorld;
	return <Image aria-hidden className="w-5 shrink-0 rounded-xs" />;
}
