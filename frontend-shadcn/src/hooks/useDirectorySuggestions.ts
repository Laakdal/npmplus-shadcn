import { useMemo } from "react";
import { getDirectory } from "src/modules/Directory";

const useDirectorySuggestions = (items: { meta?: { directory?: unknown } }[] | undefined): string[] =>
	useMemo(
		() => Array.from(new Set((items ?? []).map(getDirectory).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
		[items],
	);

export { tidyDirectory } from "src/modules/Directory";
export { useDirectorySuggestions };
