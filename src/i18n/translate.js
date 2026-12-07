import { storage } from '../utils/storage'
import bn from './bn'

/**
 * Tiny gettext-style translation layer. The ENGLISH text is the key; the Bangla dictionary maps it to Bangla.
 *   t('Sign in')                      -> 'সাইন ইন করুন' (bn) / 'Sign in' (en)
 *   t('Delete “{0}”?', [name])        -> placeholders {0}, {1} … filled from the array
 * Text that was already interpolated and stored by a service (notifications, history, audit log) is translated too:
 * dictionary keys containing {n} placeholders act as patterns (see `compilePatterns`).
 * Anything without a dictionary entry falls back to the English text, so nothing ever breaks.
 */
export const LANGUAGES = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'bn', label: 'বাংলা', short: 'বাং' },
]
const STORAGE_KEY = 'language'
const DEFAULT_LANG = 'en'

let current = null
const listeners = new Set()

export function getLanguage() {
  if (current) return current
  const saved = storage.get(STORAGE_KEY)
  current = LANGUAGES.some((l) => l.code === saved) ? saved : DEFAULT_LANG
  return current
}

export function setLanguage(code) {
  if (!LANGUAGES.some((l) => l.code === code)) return current
  current = code
  storage.set(STORAGE_KEY, code) // persisted in LocalStorage
  listeners.forEach((fn) => fn(code))
  return code
}

/** Re-read the saved language (another tab changed it). */
export function syncLanguage() {
  const saved = storage.get(STORAGE_KEY)
  if (LANGUAGES.some((l) => l.code === saved) && saved !== current) { current = saved; listeners.forEach((fn) => fn(saved)) }
  return current
}

export function subscribeLanguage(fn) { listeners.add(fn); return () => listeners.delete(fn) }

// ---- dictionary ----
const PH = /\{(\d+)\}/g
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function compilePatterns(dict) {
  return Object.entries(dict)
    .filter(([k]) => /\{\d+\}/.test(k))
    .map(([key, value]) => {
      const order = []
      const parts = key.split(PH)
      const body = parts.map((part, i) => {
        if (i % 2 === 0) return escapeRe(part)
        order.push(Number(part))
        // two placeholders in a row ("{0}{1}"): the first stops before an optional " — note" suffix carried by the second
        const adjacent = parts[i + 1] === '' && i + 2 < parts.length
        return adjacent ? '((?:(?! — )[\\s\\S])*)' : '([\\s\\S]*?)'
      }).join('')
      return { re: new RegExp(`^${body}$`), order, value, weight: key.replace(PH, '').length }
    })
    .sort((a, b) => b.weight - a.weight) // most specific pattern first
}

const dictionaries = { bn }
const patternCache = {}
const patternsFor = (lang) => (patternCache[lang] ??= compilePatterns(dictionaries[lang] ?? {}))

function fill(template, params) {
  if (params == null) return template
  return template.replace(PH, (m, i) => (params[i] !== undefined && params[i] !== null ? String(params[i]) : m))
}

function lookup(text, lang) {
  const dict = dictionaries[lang]
  if (!dict) return undefined
  if (Object.prototype.hasOwnProperty.call(dict, text)) return dict[text]
  for (const p of patternsFor(lang)) {
    const m = p.re.exec(text)
    if (!m) continue
    const values = []
    p.order.forEach((idx, g) => { const raw = m[g + 1]; values[idx] = translate(raw, undefined, lang) }) // captured pieces (status names, labels…) translate too
    return fill(p.value, values)
  }
  return undefined
}

function translate(text, params, lang) {
  if (typeof text !== 'string' || text === '') return text
  let hit = lookup(text, lang)
  if (hit === undefined && /^\s|\s$/.test(text)) { // captured fragments often carry surrounding spaces: translate the core, keep the spaces
    const [, lead, core, tail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)
    const inner = core ? lookup(core, lang) : undefined
    if (inner !== undefined) hit = `${lead}${inner}${tail}`
  }
  return fill(hit !== undefined ? hit : text, params)
}

/** Translate `text` into the current language. Safe to call anywhere (components, services, validators). */
export function tr(text, params) {
  const lang = getLanguage()
  if (lang === DEFAULT_LANG && params == null) return text
  if (lang === DEFAULT_LANG) return fill(text, params)
  return translate(text, params, lang)
}

/** Translate a comma-separated list of names (e.g. document names) item by item. */
export const trList = (text) => (typeof text === 'string' ? text.split(', ').map((x) => tr(x)).join(getLanguage() === 'bn' ? '، ' : ', ') : text)

/** Translate into a specific language (used by tests). */
export const trIn = (lang, text, params) => (lang === DEFAULT_LANG ? fill(text, params) : translate(text, params, lang))
export const hasTranslation = (text, lang = 'bn') => lookup(text, lang) !== undefined
export const dictionaryFor = (lang) => dictionaries[lang] ?? {}

// ---- number / date helpers (Bangla numerals in Bangla mode) ----
const locale = (lang) => (lang === 'bn' ? 'bn-BD' : 'en-GB')
export const formatNumber = (value, lang = getLanguage()) => (value === null || value === undefined || value === '' || Number.isNaN(Number(value)) ? value : new Intl.NumberFormat(locale(lang)).format(Number(value)))
export const localeFor = locale
