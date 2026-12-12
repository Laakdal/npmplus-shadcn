import { createContext, type ReactNode, useCallback, useContext, useLayoutEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";

// Not the original UI's key, so a theme saved there doesn't override the dark default here.
// public/theme.js reads it too, to set the theme before the first paint.
const StorageKey = "npmplus-theme";
export const Light = "light";
export const Dark = "dark";
const Switching = "theme-switching";

export type Theme = typeof Light | typeof Dark;

interface ThemeContextType {
	theme: Theme;
	toggleTheme: () => void;
	setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
	const [theme, setThemeNow] = useState<Theme>(() => (localStorage.getItem(StorageKey) === Light ? Light : Dark));

	const setTheme = useCallback((next: Theme) => {
		const root = document.documentElement;
		root.classList.add(Switching);
		flushSync(() => setThemeNow(next));
		getComputedStyle(root).color;
		root.classList.remove(Switching);
	}, []);

	useLayoutEffect(() => {
		document.documentElement.classList.toggle(Dark, theme === Dark);
		localStorage.setItem(StorageKey, theme);
	}, [theme]);

	const toggleTheme = useCallback(() => setTheme(theme === Light ? Dark : Light), [theme, setTheme]);
	const value = useMemo(() => ({ theme, setTheme, toggleTheme }), [theme, setTheme, toggleTheme]);

	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextType {
	const context = useContext(ThemeContext);
	if (!context) {
		throw new Error("useTheme must be used within a ThemeProvider");
	}
	return context;
}
