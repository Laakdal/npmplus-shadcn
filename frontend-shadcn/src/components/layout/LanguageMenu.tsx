import { Button } from "src/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "src/components/ui/dropdown-menu";
import { useLocaleState } from "src/context";
import { changeLocale, getFlagCodeForLocale, intl, localeOptions, T } from "src/locale";
import { Flag } from "./Flag";

export function LanguageMenu() {
	const { locale, setLocale } = useLocaleState();

	const changeTo = (lang: string) => {
		changeLocale(lang);
		setLocale(lang);
		location.reload();
	};

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={<Button variant="ghost" size="icon" aria-label={intl.formatMessage({ id: "language" })} />}
			>
				<Flag countryCode={getFlagCodeForLocale(locale)} />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="max-h-[50vh] w-48">
				<DropdownMenuRadioGroup value={locale?.slice(0, 2)} onValueChange={changeTo}>
					{localeOptions.map(([code, region]) => (
						<DropdownMenuRadioItem key={code as string} value={code}>
							<Flag countryCode={getFlagCodeForLocale(code as string)} />
							<T id={`locale-${region}`} />
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
