import * as vscode from 'vscode';
import { DICTIONARY, LOCALE_LABELS, type Locale } from './messages';

export type { Locale };
export { LOCALE_LABELS };

/** Maps a VS Code display language (e.g. `zh-cn`, `ja`, `en`) to a bunded locale. */
export function resolveLocale(raw: string | undefined): Locale {
  const value = (raw ?? '').toLowerCase();
  if (value.startsWith('zh')) {
    return 'zh-cn';
  }
  if (value.startsWith('ja')) {
    return 'ja';
  }
  return 'en';
}

/** Replaces `{0}`, `{1}`, … in a translated string. */
export function formatMessage(template: string, args: ReadonlyArray<string | number>): string {
  if (args.length === 0) {
    return template;
  }
  return template.replace(/\{(\d+)\}/g, (match, index: string) => {
    const arg = args[Number(index)];
    return arg === undefined ? match : String(arg);
  });
}

export function translate(
  locale: Locale,
  key: string,
  ...args: ReadonlyArray<string | number>
): string {
  const entry = DICTIONARY[key];
  const text = locale === 'zh-cn' ? entry?.[0] : locale === 'ja' ? entry?.[1] : undefined;
  return formatMessage(text ?? key, args);
}

let currentLocale: Locale = 'en';

export function initI18n(): Locale {
  currentLocale = resolveLocale(vscode.env.language);
  return currentLocale;
}

export function getLocale(): Locale {
  return currentLocale;
}

/** Translates UI copy for the extension host using the negotiated VS Code locale. */
export function t(key: string, ...args: ReadonlyArray<string | number>): string {
  return translate(currentLocale, key, ...args);
}

/**
 * Flat `{ english: translated }` map for a webview's own `t()` helper.
 * English needs no map (the key is the copy); other locales get one flat object
 * injected into the HTML so both webviews share the same wording as the host.
 */
export function webviewDictionary(locale: Locale = currentLocale): Record<string, string> {
  if (locale === 'en') {
    return {};
  }
  const index = locale === 'zh-cn' ? 0 : 1;
  const dictionary: Record<string, string> = {};
  for (const [key, translations] of Object.entries(DICTIONARY)) {
    dictionary[key] = translations[index];
  }
  return dictionary;
}

/** `lang` attribute for a webview document. */
export function htmlLang(locale: Locale = currentLocale): string {
  return locale === 'zh-cn' ? 'zh-CN' : locale === 'ja' ? 'ja' : 'en';
}

/** JSON for the `window.__HERDR_I18N__` bootstrap, safe to inline in `<script>`. */
export function webviewI18nJson(locale: Locale = currentLocale): string {
  return JSON.stringify({ locale, messages: webviewDictionary(locale) })
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
