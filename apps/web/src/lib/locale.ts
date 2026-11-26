import hy from '../../messages/hy.json' with { type: 'json' };
import en from '../../messages/en.json' with { type: 'json' };
import ru from '../../messages/ru.json' with { type: 'json' };
import sourceIndex from '../../messages/source-index.json' with { type: 'json' };

export const locales = ['hy', 'en', 'ru'] as const;
export type Locale = (typeof locales)[number];
export const localeCookie = 'armtec_locale';
export function isLocale(value: unknown): value is Locale {
  return (
    typeof value === 'string' && (locales as readonly string[]).includes(value)
  );
}
export function resolveLocale(value: unknown): Locale {
  return isLocale(value) ? value : 'hy';
}
export const dictionaries: Record<Locale, Record<string, string>> = {
  hy,
  en,
  ru,
};
const messageIndex = new Map(Object.entries(sourceIndex));
for (const dictionary of Object.values(dictionaries)) {
  for (const [key, value] of Object.entries(dictionary))
    messageIndex.set(value, key);
}
export type MessageValues = Record<string, string | number>;
// Only legacy messages with suffixes need prefix matching. Unknown API text,
// public titles and learner names must not scan the entire trilingual catalog.
const prefixMessages = [...messageIndex].filter(([, key]) =>
  key === 'TaskForm.003' || key === 'hero_demo.008' || /^(lesson_ai|server|api|route)\./.test(key),
);
export function translator(locale: Locale) {
  return (key: string, values?: MessageValues) => {
    const message = dictionaries[locale][key];
    if (message === undefined)
      throw new Error(`Missing ${locale} message: ${key}`);
    return message.replace(/\{(p\d+|[a-zA-Z]+)\}/g, (token, name) =>
      values && name in values ? String(values[name]) : token,
    );
  };
}
// Compatibility boundary for authored data and legacy API messages. Never translates
// learner code, names, or arbitrary user content; only exact reviewed source messages.
export function translateText<T>(value: T, locale: Locale): T {
  if (typeof value !== 'string') return value;
  const key = messageIndex.get(value);
  if (key) return translator(locale)(key) as T;
  // These are the two legacy messages with a dynamic variable/request ID suffix.
  for (const [source, messageKey] of prefixMessages) {
    if (
      messageKey === 'TaskForm.003' &&
      value.startsWith(source) &&
      /^\d+$/.test(value.slice(source.length))
    )
      return (translator(locale)(messageKey) + value.slice(source.length)) as T;
    if (messageKey === 'hero_demo.008' && value.startsWith(source))
      return (translator(locale)(messageKey) + value.slice(source.length)) as T;
    if (
      /^(lesson_ai|server|api|route)\./.test(messageKey) &&
      value.startsWith(source + ' · ')
    )
      return (translator(locale)(messageKey) + value.slice(source.length)) as T;
  }
  return value;
}
