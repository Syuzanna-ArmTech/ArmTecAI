'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  localeCookie,
  locales,
  resolveLocale,
  translator,
  translateText,
  type Locale,
} from '../lib/locale';

const LocaleContext = createContext<{
  locale: Locale;
  setLocale: (locale: Locale) => void;
}>({ locale: 'hy', setLocale: () => {} });

export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const [locale, updateLocale] = useState(initialLocale);
  const router = useRouter();
  const setLocale = useCallback(
    (next: Locale) => {
      updateLocale(next);
      document.documentElement.lang = next;
      document.cookie = `${localeCookie}=${next}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        document
          .querySelector('main')
          ?.animate([{ opacity: 0.75 }, { opacity: 1 }], {
            duration: 180,
            easing: 'ease-out',
          });
      router.refresh();
    },
    [router],
  );
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  useEffect(() => {
    const t = translator(locale);
    const validation = (
      field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
    ) => {
      field.setCustomValidity('');
      const validity = field.validity;
      if (validity.valid) return;
      field.setCustomValidity(
        t(
          validity.valueMissing
            ? 'validation.required'
            : validity.typeMismatch
              ? 'validation.email'
              : validity.tooShort || validity.tooLong
                ? 'validation.length'
                : 'validation.invalid',
        ),
      );
    };
    const invalid = (event: Event) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLSelectElement ||
        event.target instanceof HTMLTextAreaElement
      )
        validation(event.target);
    };
    const clear = (event: Event) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLSelectElement ||
        event.target instanceof HTMLTextAreaElement
      )
        event.target.setCustomValidity('');
    };
    document
      .querySelectorAll<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >('input, select, textarea')
      .forEach((field) => {
        if (field.validity.customError) validation(field);
      });
    document.addEventListener('invalid', invalid, true);
    document.addEventListener('input', clear, true);
    return () => {
      document.removeEventListener('invalid', invalid, true);
      document.removeEventListener('input', clear, true);
    };
  }, [locale]);
  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);
  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useTranslations() {
  const { locale, setLocale } = useContext(LocaleContext);
  return useMemo(
    () => ({
      locale,
      setLocale,
      t: translator(locale),
      text: <T,>(value: T): T => translateText(value, locale),
    }),
    [locale, setLocale],
  );
}

export function LanguageSwitcher() {
  const { locale, setLocale } = useContext(LocaleContext);
  const labels = { hy: 'Հայերեն', en: 'English', ru: 'Русский' };
  return (
    <div
      className="language-switcher"
      data-locale={locale}
      role="group"
      aria-label={labels[locale]}
    >
      <span className="locale-selection" aria-hidden="true" />
      {locales.map((item) => (
        <span key={item}>
          <button
            type="button"
            lang={item}
            aria-label={labels[item]}
            aria-pressed={locale === item}
            onClick={() => setLocale(resolveLocale(item))}
          >
            {item.toUpperCase()}
          </button>
        </span>
      ))}
    </div>
  );
}

export function LocalizedText({ value }: { value: string }) {
  const { text } = useTranslations();
  return <>{text(value)}</>;
}

export function ContentLanguageNotice() {
  const { locale, t } = useTranslations();
  return locale === 'hy' ? null : (
    <p className="content-language-notice" role="note">
      {t('content.unavailable')}
    </p>
  );
}
