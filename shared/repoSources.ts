/**
 * Manga extension repository types.
 *
 * These repos host Tachiyomi/Mihon-style extension indexes. Each index is a
 * JSON array of extensions; each extension wraps one or more "sources" that
 * point at a real manga site (baseUrl).
 *
 * We can't run the Android APKs, but we CAN expose the catalog so users can
 * browse available sources by language and pick a baseUrl to feed into the
 * existing parser.
 */

export interface RepoSource {
  /** Display name of the source (e.g. "MangaDex"). */
  name: string
  /** ISO language code: "en", "ja", "zh", "ar", "all", etc. */
  lang: string
  /** Stable numeric id from the repo. */
  id: string
  /** Root URL of the manga site this source targets. */
  baseUrl: string
  /** Optional version id (some repos include this). */
  versionId?: number
  /** 1 if the source is known to sit behind Cloudflare. */
  hasCloudflare?: number
}

export interface RepoExtension {
  /** Human-readable name, e.g. "Tachiyomi: MangaDex". */
  name: string
  /** Java package name. */
  pkg: string
  /** APK filename within the repo. */
  apk: string
  /** Primary language code for the extension. */
  lang: string
  /** Internal version code. */
  code: number
  /** Semantic version string. */
  version: string
  /** 1 = NSFW, 0 = safe. */
  nsfw: number
  /** Sources offered by this extension. */
  sources: RepoSource[]
}

export interface RepoInfo {
  /** Stable slug: "keiyoushi", "yuzono", etc. */
  id: string
  /** Human-readable name. */
  name: string
  /** URL of the raw index.min.json. */
  indexUrl: string
  /** Base URL for building APK download links (derived from indexUrl). */
  apkBaseUrl: string
}

export interface RepoCatalogEntry {
  /** Extension flattened with its repo origin for display. */
  repoId: string
  repoName: string
  ext: RepoExtension
}

export interface RepoSummary {
  id: string
  name: string
  extensionCount: number
  sourceCount: number
  languages: string[]
  fetchedAt: number | null
  error?: string
}

/** Full language code → display name map for the most common languages. */
export const LANGUAGE_NAMES: Record<string, string> = {
  all: 'All',
  en: 'English',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese',
  'zh-Hans': 'Chinese (Simplified)',
  'zh-Hant': 'Chinese (Traditional)',
  es: 'Spanish',
  'es-419': 'Spanish (LATAM)',
  'pt-BR': 'Portuguese (Brazil)',
  pt: 'Portuguese',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  ru: 'Russian',
  id: 'Indonesian',
  tr: 'Turkish',
  vi: 'Vietnamese',
  ar: 'Arabic',
  th: 'Thai',
  pl: 'Polish',
  nl: 'Dutch',
  hu: 'Hungarian',
  cs: 'Czech',
  sv: 'Swedish',
  no: 'Norwegian',
  da: 'Danish',
  fi: 'Finnish',
  uk: 'Ukrainian',
  ro: 'Romanian',
  el: 'Greek',
  bg: 'Bulgarian',
  sr: 'Serbian',
  hr: 'Croatian',
  sk: 'Slovak',
  sl: 'Slovenian',
  ca: 'Catalan',
  eu: 'Basque',
  gl: 'Galician',
  he: 'Hebrew',
  fa: 'Persian',
  hi: 'Hindi',
  bn: 'Bengali',
  ms: 'Malay',
  tl: 'Tagalog',
  ceb: 'Cebuano',
  jv: 'Javanese',
  my: 'Burmese',
  km: 'Khmer',
  lo: 'Lao',
  mn: 'Mongolian',
  ne: 'Nepali',
  si: 'Sinhala',
  ta: 'Tamil',
  te: 'Telugu',
  ml: 'Malayalam',
  kn: 'Kannada',
  mr: 'Marathi',
  gu: 'Gujarati',
  pa: 'Punjabi',
  ur: 'Urdu',
  eo: 'Esperanto',
  la: 'Latin',
  et: 'Estonian',
  lv: 'Latvian',
  lt: 'Lithuanian',
  is: 'Icelandic',
  ga: 'Irish',
  cy: 'Welsh',
  br: 'Breton',
  sq: 'Albanian',
  mk: 'Macedonian',
  bs: 'Bosnian',
  az: 'Azerbaijani',
  kk: 'Kazakh',
  uz: 'Uzbek',
  ky: 'Kyrgyz',
  tt: 'Tatar',
  be: 'Belarusian',
}

/** Get a human-readable language name, falling back to the code. */
export function languageName(code: string): string {
  return LANGUAGE_NAMES[code] ?? code
}

/** Convert a language code to a flag emoji (best effort). */
export function languageFlag(code: string): string {
  if (code === 'all') return '🌐'
  // Special cases
  const map: Record<string, string> = {
    'en': '🇬🇧',
    'ja': '🇯🇵',
    'ko': '🇰🇷',
    'zh': '🇨🇳',
    'zh-Hans': '🇨🇳',
    'zh-Hant': '🇹🇼',
    'es': '🇪🇸',
    'es-419': '🇲🇽',
    'pt-BR': '🇧🇷',
    'pt': '🇵🇹',
    'fr': '🇫🇷',
    'de': '🇩🇪',
    'it': '🇮🇹',
    'ru': '🇷🇺',
    'id': '🇮🇩',
    'tr': '🇹🇷',
    'vi': '🇻🇳',
    'ar': '🇸🇦',
    'th': '🇹🇭',
    'pl': '🇵🇱',
    'nl': '🇳🇱',
    'hu': '🇭🇺',
    'cs': '🇨🇿',
    'sv': '🇸🇪',
    'uk': '🇺🇦',
    'he': '🇮🇱',
    'fa': '🇮🇷',
    'hi': '🇮🇳',
    'ms': '🇲🇾',
    'tl': '🇵🇭',
    'ceb': '🇵🇭',
    'jv': '🇮🇩',
    'my': '🇲🇲',
    'km': '🇰🇭',
    'lo': '🇱🇦',
    'bn': '🇧🇩',
    'ta': '🇮🇳',
    'te': '🇮🇳',
    'ml': '🇮🇳',
    'mr': '🇮🇳',
    'ur': '🇵🇰',
    'ca': '🇪🇸',
    'eu': '🇪🇸',
    'gl': '🇪🇸',
    'fi': '🇫🇮',
    'no': '🇳🇴',
    'da': '🇩🇰',
    'is': '🇮🇸',
    'ga': '🇮🇪',
    'cy': '🏴',
    'eo': '🌐',
    'la': '🏛️',
  }
  return map[code] ?? '🌐'
}
