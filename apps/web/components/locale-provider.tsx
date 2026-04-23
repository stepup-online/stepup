"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { isLocale, locales, translate, type Locale } from "@stepup/i18n";

const STORAGE_KEY = "stepup.locale";

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const nextLocale =
      stored && isLocale(stored)
        ? stored
        : navigator.language.toLowerCase().startsWith("hi")
          ? "hi"
          : "en";

    setLocaleState(nextLocale);
    document.documentElement.lang = nextLocale;
  }, []);

  const value = useMemo(
    () => ({
      locale,
      setLocale(nextLocale: Locale) {
        setLocaleState(nextLocale);
        window.localStorage.setItem(STORAGE_KEY, nextLocale);
        document.documentElement.lang = nextLocale;
      },
      t(key: string, vars?: Record<string, string | number>) {
        return translate(locale, key, vars);
      }
    }),
    [locale]
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);

  if (!context) {
    throw new Error("useLocale must be used inside LocaleProvider.");
  }

  return context;
}

export function LocaleSwitcher() {
  const { locale, setLocale, t } = useLocale();

  return (
    <label className="locale-switcher">
      <span>{t("locale.label")}</span>
      <select
        aria-label={t("locale.label")}
        value={locale}
        onChange={(event) => {
          const nextLocale = event.target.value;
          if (isLocale(nextLocale)) {
            setLocale(nextLocale);
          }
        }}
      >
        {locales.map((item) => (
          <option key={item} value={item}>
            {t(`locale.${item}`)}
          </option>
        ))}
      </select>
    </label>
  );
}
