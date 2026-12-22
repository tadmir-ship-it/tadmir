// Screen language (FR-20). `t` always points at the chosen language, so code can keep using
// `t.claims.title` or `const c = t.claims` at module level and still get the current text at render time.
// The choice is remembered in the browser; App re-renders the whole screen when it changes.
import { useSyncExternalStore } from 'react';
import en from './en.js';
import ja from './ja.js';

export const LANGUAGES = ['en', 'ja'];
const dictionaries = { en, ja };
const STORAGE_KEY = 'claimcrm.lang';
const listeners = new Set();

function saved() {
  try {
    const value = globalThis.localStorage?.getItem(STORAGE_KEY);
    return LANGUAGES.includes(value) ? value : 'en';
  } catch {
    return 'en';
  }
}

let current = saved();
if (globalThis.document) document.documentElement.lang = current;

export function getLanguage() {
  return current;
}

export function setLanguage(lang) {
  if (!LANGUAGES.includes(lang) || lang === current) return;
  current = lang;
  try { globalThis.localStorage?.setItem(STORAGE_KEY, lang); } catch { /* private mode: not remembered */ }
  if (globalThis.document) document.documentElement.lang = lang;
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Re-renders the calling component when the language changes; returns 'en' or 'ja'.
export function useLanguage() {
  return useSyncExternalStore(subscribe, getLanguage, getLanguage);
}

function lookup(path) {
  let value = dictionaries[current];
  for (const key of path) value = value?.[key];
  return value;
}

const isSection = (value) => value && typeof value === 'object' && !Array.isArray(value);

function section(path) {
  return new Proxy({}, {
    get(_, key) {
      const value = lookup([...path, key]);
      return isSection(value) ? section([...path, key]) : value;
    },
    has: (_, key) => isSection(lookup(path)) && key in lookup(path),
    ownKeys: () => Reflect.ownKeys(lookup(path) ?? {}),
    getOwnPropertyDescriptor: (_, key) => {
      const parent = lookup(path);
      if (!isSection(parent) || !(key in parent)) return undefined;
      return { configurable: true, enumerable: true, writable: false, value: isSection(parent[key]) ? section([...path, key]) : parent[key] };
    },
  });
}

const t = section([]);
export { t };
export default t;

// Category name in the screen language. Claim rows carry category / category_ja; category lists carry name_en / name_ja.
export function categoryName(row) {
  if (!row) return '';
  if (current === 'ja') return row.category_ja ?? row.name_ja ?? row.category ?? row.name_en ?? row.name;
  return row.category ?? row.name_en ?? row.name;
}
