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

// Trash words alone are not a pickup question ("my trash cart is broken", "recycle a TV at the drop-off event"),
// so English needs a word about the schedule too, or one of the set phrases like "trash day".
const TRASH_EN = /\b(trash|garbage|refuse|rubbish|recycl\w*|yard waste|compost|bulk (?:pick ?up|items?)|bins?|carts?)\b/i;
const TRASH_DAY_EN = /\b(?:trash|garbage|refuse|recycling|pick[- ]?up|collection|yard waste)\s+day\b/i;
const SCHEDULE_EN = /\b(when|what day|which day|days?|schedule|picked up|pick[- ]?up(?!\s+(?:a|an|my|the|some)\b)|collected|collection|delay(?:ed|s)?|shift(?:ed|s)?|mov(?:e|ed|es)|chang(?:e|ed|es)|come|comes|coming|this week|next week|tomorrow|today|holiday)\b/i;
// "جمع" alone is avoided on purpose: it is part of "الجمعة" (Friday).
const TRASH_AR = /القمامة|القمامه|النفايات|الزبالة|زبالة|الزباله|إعادة التدوير|اعادة التدوير|التدوير|مخلفات الحديقة|الحاويات|الحاوية|البراميل|جمع القمامة|جمع النفايات/u;
// As in English, a trash word needs a word about the schedule ("a broken bin" is not a pickup question).
// Includes the Iraqi and Levantine "when" (شوكت، إمتى، وقتيش) and "take away" (يشيلون، ياخذون).
const SCHEDULE_AR = /متى|شوكت|شوقت|إمتى|امتى|ايمتى|إيمتى|أيمتى|وقتيش|متين|يوم|أيام|ايام|موعد|مواعيد|جدول|يمر|يمرون|تمر|يجي|يجون|تجي|يأخذ|ياخذ|يشيل|يشيلون|يلم|يجمع|تجمع|تُجمع|جمع|يتأخر|يتاخر|تأخير|تاخير|يتغير|تتغير|تغيير|الأسبوع|الاسبوع|العطلة|عطلة|العيد|عيد|الجمعة|السبت|الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|غدا|بكرة|بكره|باچر|باجر/u;

// "open jobs" or "open house" describe something else that is open, not the building.
const STATUS_EN = /\b(open(?!\s+(?:jobs?|positions?|roles?|vacanc(?:y|ies)|house|enrollment|registration|records?|data|mic|swim|skate|gym)\b)|opened|opening|closed|close|closing|closure|hours|in[- ]service|operating|staffed|drop (?:off|by)|go to|visit)\b/i;
// Modern Standard Arabic plus common Levantine and Iraqi forms ("فاتح", "مسكر", "بيفتح").
const STATUS_AR = /مفتوح|مفتوحة|مفتوحين|يفتح|تفتح|بيفتح|بتفتح|فاتح|فاتحة|فاتحين|مغلق|مغلقة|يغلق|تغلق|مسكر|مسكرة|مسكرين|يسكر|بيسكر|مقفل|مقفلة|دوام|يداوم|ساعات|مواعيد|أوقات|اوقات|يعمل|تعمل|شغال|شغالة/u;
const CLOSED_EN = /\b(closed|closures?|shut)\b/i;
const CLOSED_AR = /مغلق|مغلقة|مسكر|مسكرة|مسكرين|مقفل|مقفلة|إغلاق|اغلاق/u;

const DECK_EN = /\bdecks?\b/i;
const DECK_AR = /سطح خشبي|السطح الخشبي|الديك|ديك|شرفة خشبية|منصة خشبية|تراس خشبي|التراس/u;
// Distance to a boundary. "2 ft off the ground" is a height, so bare feet do not count.
const DISTANCE_EN = /\b(property line|lot line|setbacks?|how (?:close|far)|distance|(?:feet|ft) from|rear yard|back ?yard|back of (?:my|the) (?:lot|yard|property)|from (?:the|my) (?:fence|neighbou?r|line))/i;
const DISTANCE_AR = /حدود|خط الملكية|خط الأرض|الحد الخلفي|كم يبعد|كم يجب أن يبعد|المسافة|مسافة|قريب|بعيد/u;

const PERMIT_EN = /\bpermits?\b|\bdo i need (?:a |an |to (?:get|apply|file) )?(?:permit|approval|license)|\bneed approval\b/i;
// Iraqi Arabic says "إجازة بناء" for a building permit; "إجازة" alone also means a holiday, so it needs "بناء" or a verb of need.
const PERMIT_AR = /تصريح|ترخيص|رخصة|إذن|اذن|موافقة|إجازة بناء|اجازة بناء|(?:أحتاج|احتاج|نحتاج|يحتاج|تحتاج|لازم|يلزم|يلزمني|يلزمنا)\s+(?:إلى\s+|الى\s+)?(?:إجازة|اجازة)/u;

// "district" alone would also match "district court", and a zoning board meeting is not a parcel question.
const ZONING_EN = /\b(zoning|zoned|zone)\b|\bdistrict\b(?!\s+court)/i;
const ZONING_NOT_PARCEL_EN = /\bzoning (?:board|commission|appeals?|ordinance (?:change|amendment)|meeting)|board of (?:zoning )?appeals|planning commission/i;
const ZONING_ASK_EN = /\bwhat (?:zone|zoning)|\bwhich (?:zone|zoning)|\bzoned\b|\bzoning (?:district|of|for)\b|\b(?:my|our|the) (?:house|home|property|lot|parcel|land)\b/i;
// Arabic speakers often borrow the English word ("الزوننغ"), or ask whether a lot is residential or commercial.
const ZONING_AR = /تقسيم المناطق|التصنيف|المنطقة التنظيمية|زونينغ|زوننج|زوننغ|زونينج|زونق|التنظيم|سكني(?:ة)?\s+(?:أو|او|لو|ولا|وإلا)\s+تجاري(?:ة)?|تجاري(?:ة)?\s+(?:أو|او|لو|ولا|وإلا)\s+سكني(?:ة)?/u;

const NOTICES_EN = /\b(closures?|anything closed|what(?:'s| is| are) closed|alerts?|notices?|announcements?)\b/i;
const NOTICES_AR = /إغلاقات|اغلاقات|إشعارات|اشعارات|تنبيهات|إعلانات|اعلانات/u;

/** Removes Arabic short vowels and the shadda, so "مسكّر" matches "مسكر". */
export function stripArabicMarks(text: string): string {
  return text.replace(/[ً-ٰٟـ]/g, '');
}

// Words worth correcting when one letter is off ("comunity", "recyling", "tomorow"). Only words of six letters
// or more are corrected, and real words that sit one letter away from a vocabulary word are left alone.
const VOCAB = [
  'community', 'library', 'conservatory', 'athletic', 'district', 'treasurer', 'department', 'recycling', 'recycle',
  'garbage', 'rubbish', 'collection', 'christmas', 'thanksgiving', 'tomorrow', 'wednesday', 'thursday', 'saturday',
  'property', 'driveway', 'holiday', 'memorial', 'independence', 'permit', 'center', 'zoning',
];
const KEEP = new Set(['garage', 'garages', 'properly', 'closer', 'closet', 'opened', 'opener', 'centre', 'centres', 'permits', 'holidays', 'recycled', 'recycles', 'collections', 'districts', 'libraries', 'centers', 'departments', 'toning', 'honing', 'boning', 'coning', 'zonings', 'zoned']);

function damerauAtMost(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length] <= max;
}

export function correctTypos(text: string): string {
  return text.replace(/[A-Za-z]{6,}/g, (w) => {
    const lw = w.toLowerCase();
    if (VOCAB.includes(lw) || KEEP.has(lw)) return w;
    const max = lw.length >= 9 ? 2 : 1;
    const hit = VOCAB.find((v) => damerauAtMost(lw, v, max));
    return hit ?? w;
  });
}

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
  const text = correctTypos(stripArabicMarks(normalizeDigits(rawText)).trim());
  const lang = detectLang(text);
  const dates = findDates(text, todayYmd);
  const weeks = findWeeks(text, todayYmd);
  const address = findAddress(text, streets);
  const facilities = [...new Set(findFacilities(text).map((f) => f.id))];
  const allBuildings = mentionsAllCityBuildings(text);
  const project = PROJECTS.find(([, re]) => re.test(text))?.[0] ?? null;

  const intents: Intent[] = [];
  const statusWords = has(STATUS_EN, text) || has(STATUS_AR, text);

  // Trash pickup: a trash word plus a schedule word, in either language, or a set phrase like "trash day".
  const trash = (has(TRASH_EN, text) && has(SCHEDULE_EN, text)) || has(TRASH_DAY_EN, text) || (has(TRASH_AR, text) && has(SCHEDULE_AR, text));

  const deck = has(DECK_EN, text) || has(DECK_AR, text);
  const distance = has(DISTANCE_EN, text) || has(DISTANCE_AR, text);
  const permit = has(PERMIT_EN, text) || has(PERMIT_AR, text);

  // A named building with a status word or a date is a facility question.
  if (facilities.length && (statusWords || dates.length)) intents.push('facility_status');
  // "Is anything closed", or "which city buildings are closed": the posted notices answer it.
  const closureWords = has(NOTICES_EN, text) || has(NOTICES_AR, text) || has(CLOSED_EN, text) || has(CLOSED_AR, text);
  if (!facilities.length && closureWords && (allBuildings || has(NOTICES_EN, text) || has(NOTICES_AR, text) || !trash)) intents.push('notices');

  if (trash) intents.push('trash_pickup');
  if (permit && project) intents.push('permit');
  if (deck && (distance || (address && !permit))) intents.push('deck_setback');

  // "تصنيف" alone means any classification, so without the article it counts only next to an address.
  const zoningWords = (has(ZONING_EN, text) && !has(ZONING_NOT_PARCEL_EN, text)) || has(ZONING_AR, text) || (Boolean(address) && /تصنيف/u.test(text));
  if (zoningWords && (address || has(ZONING_ASK_EN, text) || has(ZONING_AR, text))) intents.push('zoning');

  return { text, lang, intents, facilities, allBuildings, dates, weeks, address, project };
}
