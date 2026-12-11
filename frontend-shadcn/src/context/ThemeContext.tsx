import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";

// Not the original UI's key, so a theme saved there doesn't override the dark default here.
const StorageKey = "npmplus-theme";
export const Light = "light";
export const Dark = "dark";
const Fading = "theme-transition";
const FadeTime = 500;

export type Theme = typeof Light | typeof Dark;

interface ThemeContextType {
	theme: Theme;
	toggleTheme: () => void;
	setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
	const [theme, setThemeNow] = useState<Theme>(() => (localStorage.getItem(StorageKey) === Light ? Light : Dark));
	const fadeTimer = useRef<number>(undefined);

	const setTheme = useCallback((next: Theme) => {
		if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
			const root = document.documentElement;
			root.classList.add(Fading);
			window.clearTimeout(fadeTimer.current);
			fadeTimer.current = window.setTimeout(() => root.classList.remove(Fading), FadeTime);
		}
		setThemeNow(next);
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
