import type { Locale } from "./locales";

/** The plural suffixes i18next adds to a key when it is called with `count`. */
type PluralSuffix = "zero" | "one" | "two" | "few" | "many" | "other";

/**
 * The shape a translation must have, taken from the Japanese resource:
 * the same keys, with any string as each value.
 * A key whose text uses {{count}} may also have plural forms such as `key_one`.
 */
export type TranslationOf<T> = {
  [K in keyof T]: T[K] extends string ? string : TranslationOf<T[K]>;
} & {
  [K in keyof T as T[K] extends `${string}{{count}}${string}` ? `${K & string}_${PluralSuffix}` : never]?: string;
};

type DeepPartial<T> = { [K in keyof T]?: T[K] extends string ? string : DeepPartial<T[K]> };

/** Locales other than ja and en: each translates what it can, and falls back to English for the rest. */
export type OtherLocaleTranslations<T> = Partial<Record<Exclude<Locale, "ja" | "en">, DeepPartial<TranslationOf<T>>>>;

/** Every dotted key of a resource that leads to a string, such as "field.title". */
export type TranslationKey<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${TranslationKey<T[K]>}`;
}[keyof T & string];

/** The (Japanese) text at a dotted key. */
export type TranslationAt<T, Key extends string> = Key extends `${infer Head}.${infer Rest}`
  ? Head extends keyof T
    ? TranslationAt<T[Head], Rest>
    : never
  : Key extends keyof T
    ? T[Key]
    : never;

/** The names of the {{variables}} in a text. */
export type InterpolationKeys<Text> = Text extends `${string}{{${infer Name}}}${infer Rest}`
  ? Name | InterpolationKeys<Rest>
  : never;

/** No second argument for a plain text; a value for each {{variable}} otherwise. */
export type InterpolationArgs<Text> = [InterpolationKeys<Text>] extends [never]
  ? []
  : [values: Record<InterpolationKeys<Text>, string | number>];

/** A typed `t` for one namespace. */
export type Translate<T> = <Key extends TranslationKey<T>>(
  key: Key,
  ...args: InterpolationArgs<TranslationAt<T, Key>>
) => string;

/** A translation namespace, owned by the slice that uses it. */
export type Namespace<T> = {
  name: string;
  /** Japanese and English, always loaded. */
  resources: Partial<Record<Locale, unknown>>;
  /** The other languages' translations, loaded when one of them is chosen. */
  others?: () => Promise<Partial<Record<Locale, unknown>>>;
  /** Only carries the resource type. */
  readonly shape?: T;
};
