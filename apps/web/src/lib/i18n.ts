// Shared locale entry point. UI uses useTranslations() from LocaleProvider.
export {
  dictionaries,
  locales,
  resolveLocale,
  translator,
  translateText,
} from './locale';
export type { Locale, MessageValues } from './locale';
