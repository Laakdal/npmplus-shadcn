import { cn } from "cn";
import type { ReactNode } from "react";
import { useCheckVersion, useHealth } from "src/hooks";
import { T } from "src/locale";

function FooterLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
	return (
		<li className="px-2 lg:border-l lg:px-4 lg:first:border-l-0 lg:first:pl-0 lg:last:pr-0">
			<a href={href} target="_blank" rel="noreferrer" className={cn("hover:underline", className)}>
				{children}
			</a>
		</li>
	);
}

// Laid out like Cloudflare's footer: one bordered bar, links split by thin lines, the licence last in grey.
// Narrower screens wrap the links, so they drop the lines that would start a row.
export function AppFooter() {
	const health = useHealth();
	const { data: versionData } = useCheckVersion();

	const version = health.data?.version || "";
	const githubTag = version.split("-").slice(0, 4).join("-");
	const githubLinkType = githubTag.length < 13 ? "tree" : "releases/tag";

	return (
		<footer className="flex min-h-12 flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t px-4 py-2 text-[13px] leading-4 md:px-6">
			<ul className="flex flex-wrap items-center justify-center gap-y-1">
				<FooterLink href="https://github.com/ZoeyVid/NPMplus">
					<T id="footer.github" />
				</FooterLink>
				<FooterLink href="https://github.com/Laakdal/npmplus-shadcn">
					<T id="footer.ui-source" />
				</FooterLink>
				<FooterLink href="https://jc21.com">jc21.com</FooterLink>
				<FooterLink href="https://github.com/ZoeyVid">ZoeyVid</FooterLink>
				<FooterLink href={`https://github.com/ZoeyVid/NPMplus/${githubLinkType}/${githubTag}`}>
					{version}
				</FooterLink>
				{versionData?.updateAvailable && versionData.latest && (
					<FooterLink
						href={`https://github.com/ZoeyVid/NPMplus/releases/tag/${versionData.latest}`}
						className="font-semibold text-amber-700 dark:text-amber-400"
					>
						<T id="update-available" data={{ latestVersion: versionData.latest }} />
					</FooterLink>
				)}
			</ul>
			<span className="text-muted-foreground">© {new Date().getFullYear()} AGPL-3.0 (and MIT)</span>
		</footer>
	);
}
