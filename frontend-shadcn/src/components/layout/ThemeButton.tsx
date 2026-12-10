import { IconMoon, IconSun } from "@tabler/icons-react";
import { Button } from "src/components/ui/button";
import { useTheme } from "src/hooks";
import { intl } from "src/locale";

export function ThemeButton() {
	const { theme, toggleTheme } = useTheme();
	return (
		<Button
			variant="ghost"
			size="icon"
			aria-label={intl.formatMessage({ id: "theme" })}
			title={intl.formatMessage({ id: theme === "dark" ? "user.switch-light" : "user.switch-dark" })}
			onClick={toggleTheme}
		>
			{theme === "dark" ? <IconSun /> : <IconMoon />}
		</Button>
	);
}
