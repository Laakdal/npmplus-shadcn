import { cn } from "cn";
import type { ReactNode } from "react";
import { useCheckVersion, useHealth } from "src/hooks";
import { T } from "src/locale";

function FooterLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
	return (
		<li className="px-2 xl:border-l xl:px-4 xl:first:border-l-0 xl:first:pl-0 xl:last:pr-0">
			<a
				href={href}
				target="_blank"
				rel="noreferrer"
				className={cn(
					"inline-block rounded-sm py-1 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 xl:py-0",
					className,
				)}
			>
				{children}
			</a>
		</li>
	);
}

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
