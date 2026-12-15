"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Locale = "id" | "en";
export type ThemeMode = "light" | "dark";

interface PreferencesContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const LOCALE_KEY = "tiquet_locale";
const THEME_KEY = "tiquet_theme";

const PreferencesContext = createContext<PreferencesContextValue>({
  locale: "id",
  setLocale: () => {},
  toggleLocale: () => {},
  theme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
});

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("id");
  const [theme, setThemeState] = useState<ThemeMode>("light");

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      try {
        const savedLocale = window.localStorage.getItem(LOCALE_KEY);
        if (savedLocale === "id" || savedLocale === "en") {
          setLocaleState(savedLocale);
          document.documentElement.lang = savedLocale;
        }
        const savedTheme = window.localStorage.getItem(THEME_KEY);
        if (savedTheme === "dark" || savedTheme === "light") {
          setThemeState(savedTheme);
          document.documentElement.classList.toggle("dark", savedTheme === "dark");
        }
      } catch {
        // Ignore storage restrictions
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = next;
    try {
      window.localStorage.setItem(LOCALE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === "id" ? "en" : "id");
  }, [locale, setLocale]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "light" ? "dark" : "light");
  }, [theme, setTheme]);

  const value = useMemo(
    () => ({ locale, setLocale, toggleLocale, theme, setTheme, toggleTheme }),
    [locale, setLocale, toggleLocale, theme, setTheme, toggleTheme],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  return useContext(PreferencesContext);
}
