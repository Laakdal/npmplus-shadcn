import { useMemo } from "react";

const getDirectory = (item: { meta?: { directory?: unknown } }): string => {
	const dir = item?.meta?.directory;
	return typeof dir === "string" ? dir.trim() : "";
};

const useDirectorySuggestions = (items: { meta?: { directory?: unknown } }[] | undefined): string[] =>
	useMemo(
		() => Array.from(new Set((items ?? []).map(getDirectory).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
		[items],
	);

/** Meta as the Reference saves it: the group trimmed, and left out when empty. */
const tidyDirectory = ({ directory, ...meta }: Record<string, any>): Record<string, any> => {
	const trimmed = getDirectory({ meta: { directory } });
	return trimmed ? { ...meta, directory: trimmed } : meta;
};

export { getDirectory, tidyDirectory, useDirectorySuggestions };
