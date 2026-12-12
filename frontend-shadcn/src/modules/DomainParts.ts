const secondLevel = new Set(["ac", "co", "com", "edu", "gov", "net", "or", "org"]);

export function domainParts(domain: string): [subdomain: string, mainDomain: string] {
	if (/^[\d.]+$/.test(domain) || domain.includes(":")) return [domain, ""];
	const labels = domain.split(".");
	const tld = labels.at(-1) ?? "";
	const size = tld.length === 2 && secondLevel.has(labels.at(-2) ?? "") ? 3 : 2;
	if (labels.length <= size) return [domain, ""];
	return [labels.slice(0, -size).join("."), `.${labels.slice(-size).join(".")}`];
}
