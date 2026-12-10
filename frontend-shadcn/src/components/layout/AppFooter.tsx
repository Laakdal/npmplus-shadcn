import type { ReactNode } from "react";
import { useCheckVersion, useHealth } from "src/hooks";
import { T } from "src/locale";

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
	return (
		<a href={href} target="_blank" rel="noreferrer" className="hover:text-foreground hover:underline">
			{children}
		</a>
	);
}

export function AppFooter() {
	const health = useHealth();
	const { data: versionData } = useCheckVersion();

	const version = health.data?.version || "";
	const githubTag = version.split("-").slice(0, 4).join("-");
	const githubLinkType = githubTag.length < 13 ? "tree" : "releases/tag";

	return (
		<footer className="mx-auto flex w-full max-w-[1600px] flex-wrap gap-x-4 gap-y-1 px-4 py-4 text-xs text-muted-foreground md:px-6">
			<span>© {new Date().getFullYear()} AGPL-3.0 (and MIT)</span>
			<FooterLink href="https://jc21.com">jc21.com</FooterLink>
			<FooterLink href="https://github.com/ZoeyVid">ZoeyVid</FooterLink>
			<FooterLink href="https://github.com/ZoeyVid/NPMplus">
				<T id="footer.github" />
			</FooterLink>
			<FooterLink href="https://github.com/Laakdal/npmplus-shadcn">
				<T id="footer.ui-source" />
			</FooterLink>
			<FooterLink href={`https://github.com/ZoeyVid/NPMplus/${githubLinkType}/${githubTag}`}>
				{version}
			</FooterLink>
			{versionData?.updateAvailable && versionData.latest && (
				<span className="font-semibold text-amber-700 dark:text-amber-400">
					<FooterLink href={`https://github.com/ZoeyVid/NPMplus/releases/tag/${versionData.latest}`}>
						<T id="update-available" data={{ latestVersion: versionData.latest }} />
					</FooterLink>
				</span>
			)}
		</footer>
	);
}
