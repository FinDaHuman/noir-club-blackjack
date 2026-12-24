import type { Result } from './game';
import type { Settings } from './settings';
import { vi } from './vi';

export type Language = 'en' | 'vi';
let language: Language = 'en';
export const resolveLanguage = (choice: Settings['language']): Language =>
  choice === 'auto' ? (/^vi\b/i.test(navigator.language) ? 'vi' : 'en') : choice;
export const setLanguage = (next: Language) => {
  language = next;
};
const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, name) => String(values[name] ?? whole));
/** English is the key, so a missing translation still reads correctly. */
export const t = (text: string, values: Record<string, string | number> = {}) =>
  fill(language === 'vi' ? (vi[text] ?? text) : text, values);

const PATTERNS: [RegExp, string][] = [
  [/^Your turn · hand (\d)$/, 'Lượt bạn · tay $1'],
  [/^Split aces · one card to hand (\d)$/, 'Tách Át · tay $1 nhận một lá'],
  [/^Dealing to hand (\d)…$/, 'Đang chia cho tay $1…'],
];
/** Translates sentences stored with a game: table messages and strategy reasons. */
export function tx(text: string) {
  if (language === 'en' || vi[text]) return t(text);
  for (const [pattern, result] of PATTERNS)
    if (pattern.test(text)) return text.replace(pattern, result);
  return text
    .split(/(?<=[.?]) /)
    .map((sentence) => t(sentence))
    .join(' ');
}
export const tSituation = (text: string) =>
  language === 'en'
    ? text
    : text.replace(/^Hand/, t('Hand')).replace('(soft ', '(mềm ').replace(' vs ', ' gặp ');
export const tResult = (result: Result) => (language === 'en' ? result : t(result));
