/**
 * Turns a resident's question into intents and the details each intent needs. This runs without a language
 * model, in the browser, so it is deliberately narrow: it recognises the question types the tools answer and
 * says plainly when a question is outside them. In GovAI the assistant's own model would do this step and call
 * the same tools through MCP.
 */
import { findAddress, type AddressMention, type StreetIndex } from '../core/address';
import { findFacilities, mentionsAllCityBuildings } from '../core/facilities';
import type { Lang } from '../core/types';
import { findDates, findWeeks, normalizeDigits, type DateMention, type WeekMention } from './dates';

export type Intent = 'facility_status' | 'trash_pickup' | 'deck_setback' | 'permit' | 'zoning' | 'notices';

export const PERMIT_PROJECTS = ['deck', 'fence', 'shed', 'pool', 'driveway', 'roof'] as const;
export type PermitProject = (typeof PERMIT_PROJECTS)[number];

export interface ParsedQuestion {
  text: string;
  lang: Lang;
  intents: Intent[];
  facilities: string[];
  allBuildings: boolean;
  dates: DateMention[];
  weeks: WeekMention[];
  address: AddressMention | null;
  project: PermitProject | null;
}

const has = (re: RegExp, s: string) => re.test(s);

const TRASH_EN = /\b(trash|garbage|refuse|rubbish|recycl\w*|yard waste|bulk (?:pick ?up|items?)|trash day|pick[- ]?up day|bins?|carts?)\b/i;
const TRASH_WEAK_EN = /\b(pick[- ]?up|collection|collected|picked up)\b/i;
// "جمع" alone is avoided on purpose: it is part of "الجمعة" (Friday).
const TRASH_AR = /القمامة|القمامه|النفايات|الزبالة|زبالة|الزباله|إعادة التدوير|اعادة التدوير|التدوير|مخلفات الحديقة|الحاويات|الحاوية|البراميل|جمع القمامة|جمع النفايات/u;

const STATUS_EN = /\b(open|opened|opening|closed|close|closing|closure|hours|in[- ]service|operating|staffed|drop (?:off|by)|go to|visit)\b/i;
const STATUS_AR = /مفتوح|مفتوحة|يفتح|تفتح|مغلق|مغلقة|يغلق|تغلق|مسكر|مسكرة|دوام|يداوم|ساعات|مواعيد|أوقات|اوقات|يعمل|تعمل/u;

const DECK_EN = /\bdecks?\b/i;
const DECK_AR = /سطح خشبي|السطح الخشبي|الديك|ديك|شرفة خشبية|منصة خشبية|تراس خشبي|التراس/u;
const DISTANCE_EN = /\b(property line|lot line|setbacks?|how (?:close|far)|distance|feet|ft\b|rear yard|back ?yard|back of (?:my|the) (?:lot|yard|property)|from (?:the|my) (?:fence|neighbou?r))/i;
const DISTANCE_AR = /حدود|خط الملكية|خط الأرض|الحد الخلفي|كم يبعد|كم يجب أن يبعد|المسافة|مسافة|قريب|بعيد|قدم|أقدام/u;

const PERMIT_EN = /\bpermits?\b|\bdo i need (?:a |an |to (?:get|apply|file) )?(?:permit|approval|license)|\bneed approval\b/i;
const PERMIT_AR = /تصريح|ترخيص|رخصة|إذن|اذن|موافقة/u;

// "district" alone would also match "district court".
const ZONING_EN = /\b(zoning|zoned|zone)\b|\bdistrict\b(?!\s+court)/i;
const ZONING_AR = /تقسيم المناطق|التصنيف|المنطقة التنظيمية|زونينغ|زوننج|التنظيم/u;

const NOTICES_EN = /\b(closures?|anything closed|what(?:'s| is) closed|alerts?|notices?|announcements?)\b/i;
const NOTICES_AR = /إغلاقات|اغلاقات|إشعارات|اشعارات|تنبيهات|إعلانات|اعلانات/u;

const PROJECTS: [PermitProject, RegExp][] = [
  ['deck', /\bdecks?\b|سطح خشبي|الديك|ديك|شرفة خشبية|منصة خشبية/iu],
  ['fence', /\bfenc(?:e|es|ing)\b|سياج|سور/iu],
  ['shed', /\bsheds?\b|\baccessory (?:building|structure)s?\b|\bdetached garage\b|سقيفة|مخزن خارجي|كوخ/iu],
  ['pool', /\b(?:swimming )?pools?\b|\bhot tubs?\b|مسبح|حوض سباحة/iu],
  ['driveway', /\bdriveways?\b|ممر السيارات|مدخل السيارات/iu],
  ['roof', /\b(?:re-?)?roof(?:ing)?\b|\bshingles\b|سقف|السقف/iu],
];

export function detectLang(text: string): Lang {
  return /[؀-ۿ]/.test(text) ? 'ar' : 'en';
}

export function parseQuestion(rawText: string, todayYmd: string, streets: StreetIndex): ParsedQuestion {
  const text = normalizeDigits(rawText).trim();
  const lang = detectLang(text);
  const dates = findDates(text, todayYmd);
  const weeks = findWeeks(text, todayYmd);
  const address = findAddress(text, streets);
  const facilities = [...new Set(findFacilities(text).map((f) => f.id))];
  const allBuildings = mentionsAllCityBuildings(text);
  const project = PROJECTS.find(([, re]) => re.test(text))?.[0] ?? null;

  const intents: Intent[] = [];
  const trash = has(TRASH_EN, text) || has(TRASH_AR, text) || (has(TRASH_WEAK_EN, text) && !has(PERMIT_EN, text) && !facilities.length);
  if (trash) intents.push('trash_pickup');

  const deck = has(DECK_EN, text) || has(DECK_AR, text);
  const distance = has(DISTANCE_EN, text) || has(DISTANCE_AR, text);
  const permit = has(PERMIT_EN, text) || has(PERMIT_AR, text);
  if (permit && project) intents.push('permit');
  if (deck && (distance || (address && !permit))) intents.push('deck_setback');

  const statusWords = has(STATUS_EN, text) || has(STATUS_AR, text);
  if ((facilities.length || allBuildings) && (statusWords || dates.length) && !intents.includes('trash_pickup')) {
    intents.push('facility_status');
  } else if ((facilities.length || allBuildings) && statusWords) {
    intents.push('facility_status');
  }

  if ((has(ZONING_EN, text) || has(ZONING_AR, text)) && !intents.includes('deck_setback')) intents.push('zoning');

  if (!intents.length && (has(NOTICES_EN, text) || has(NOTICES_AR, text) || (statusWords && /\bclosed\b|مغلق/u.test(text)))) {
    intents.push('notices');
  }
  if (!intents.length && permit) intents.push('permit');

  return { text, lang, intents, facilities, allBuildings, dates, weeks, address, project };
}
