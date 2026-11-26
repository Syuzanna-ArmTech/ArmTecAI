import content from '../../messages/content.json' with { type: 'json' };
import type { Locale } from './locale';

type ContentKind = keyof typeof content;
type PublicField = 'title' | 'description' | 'statement' | 'objective';
type Translation = {
  source: Partial<Record<PublicField, string>>;
  en: Partial<Record<PublicField, string>>;
  ru: Partial<Record<PublicField, string>>;
};
const registry = content as Record<ContentKind, Record<string, Translation>>;

/** Public content only. Never supply private tests, solutions, learner code or names.
 * Match stable slug/immutable version ID AND the full authored source field set.
 * A changed source invalidates the translation instead of silently serving stale text.
 */
export function localizeContent<T extends { id?: string; slug?: string }>(
  kind: ContentKind,
  original: T,
  locale: Locale,
): { value: T; translated: boolean } {
  if (locale === 'hy') return { value: original, translated: true };
  const identity = original.slug ?? original.id ?? '';
  const translation = Object.hasOwn(registry[kind], identity)
    ? registry[kind][identity]
    : undefined;
  if (!translation) return { value: original, translated: false };
  const source = original as Record<string, unknown>;
  const fields = Object.keys(translation.source) as PublicField[];
  const publicFields = ['title', 'description', 'statement', 'objective'];
  if (
    !fields.length ||
    fields.some((field) => !publicFields.includes(field)) ||
    fields.some(
      (field) =>
        source[field] !== translation.source[field] ||
        !translation[locale][field]?.trim(),
    )
  )
    return { value: original, translated: false };
  const value = { ...original } as T & Record<PublicField, string>;
  for (const field of fields) value[field] = translation[locale][field]!;
  return { value, translated: true };
}
