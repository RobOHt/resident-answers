/**
 * Answers a resident's question by calling the tools and writing a short reply in English or Arabic.
 * Facts in the reply come only from tool results, and each reply carries the sources and the time they were checked.
 */
import { titleCaseStreet } from '../core/address';
import { describeHours, lexiconEntry, type FacilityStatus } from '../core/facilities';
import { addDays, dayInWeek, formatCheckedAt, formatClock, formatLongDate, formatShortDate, HOLIDAY_NAMES, mondayOf, WEEKDAYS, ymdInZone } from '../core/time';
import {
  cityNoticesTool,
  deckRulesTool,
  facilityStatusTool,
  permitTool,
  today,
  trashPickupTool,
  zoningTool,
  type DataProvider,
} from '../core/tools';
import type { Lang, Source, ToolCallRecord, ToolResult } from '../core/types';
import { parseQuestion, type Intent, type ParsedQuestion } from '../nlu/parse';

export interface AnswerSection {
  intent: Intent | 'needs-address' | 'unsupported';
  tone: 'yes' | 'no' | 'partial' | 'info' | 'warn' | 'error';
  /** May contain **bold** spans. */
  headline: string;
  details: string[];
  /** Verbatim quotes from the city, shown as block quotes. */
  quotes: { text: string; source: string }[];
  links: { title: string; url: string }[];
  sources: Source[];
  warnings: string[];
}

export interface Answer {
  question: string;
  lang: Lang;
  askedAt: string;
  today: string;
  parsed: ParsedQuestion;
  sections: AnswerSection[];
  needsAddress: boolean;
  trace: ToolCallRecord[];
}

const AR_WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const AR_WEEKDAYS_PLURAL = ['أيام الأحد', 'أيام الاثنين', 'أيام الثلاثاء', 'أيام الأربعاء', 'أيام الخميس', 'أيام الجمعة', 'أيام السبت'];

const tr = (lang: Lang, en: string, ar: string) => (lang === 'ar' ? ar : en);
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);

function dayName(i: number, lang: Lang): string {
  return lang === 'ar' ? AR_WEEKDAYS[i] : WEEKDAYS[i];
}

function dedupeSources(sources: Source[]): Source[] {
  const seen = new Set<string>();
  return sources.filter((s) => {
    const key = `${s.url}|${s.quote ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function traced<T>(
  trace: ToolCallRecord[],
  tool: string,
  input: Record<string, unknown>,
  run: () => Promise<ToolResult<T>>,
  summarize: (r: ToolResult<T>) => string,
): Promise<ToolResult<T>> {
  const t0 = performance.now();
  const r = await run();
  trace.push({ tool, input, ok: r.ok, ms: Math.round(performance.now() - t0), summary: r.ok ? summarize(r) : r.error ?? 'failed', output: r.data });
  return r;
}

function section(intent: AnswerSection['intent'], tone: AnswerSection['tone'], headline: string): AnswerSection {
  return { intent, tone, headline, details: [], quotes: [], links: [], sources: [], warnings: [] };
}

// ---------------------------------------------------------------------------------------------------------
// Facility status

function facilitySection(s: FacilityStatus, lang: Lang, timeZone: string): AnswerSection {
  const lex = lexiconEntry(s.facility.id);
  const fem = lang === 'ar' && lex?.genderAr === 'f';
  const name = lang === 'ar' ? s.facility.nameAr : lex?.inSentence ?? s.facility.name;
  const Name = cap(name);
  const date = formatLongDate(s.date, lang);
  const checked = s.noticesCheckedAt ? formatCheckedAt(s.noticesCheckedAt, timeZone, lang) : null;
  let out: AnswerSection;
  switch (s.status) {
    case 'closed': {
      // A closure the city explains in a notice is quoted below; the holiday name is only added when the
      // published holiday list is the sole reason.
      const reason = s.holiday && !s.noticeSentences.length ? tr(lang, ` for ${s.holiday.name}`, ` بمناسبة ${s.holiday.name}`) : '';
      out = section('facility_status', 'no', tr(lang, `**No.** ${Name} is closed on ${date}${reason}.`, `**لا.** ${name} ${fem ? 'مغلقة' : 'مغلق'} يوم ${date}${reason}.`));
      if (s.nextOpen) {
        out.details.push(
          tr(
            lang,
            `It opens again on ${formatShortDate(s.nextOpen.date)} at ${formatClock(s.nextOpen.open)}.`,
            `${fem ? 'تفتح' : 'يفتح'} مجددًا يوم ${formatShortDate(s.nextOpen.date, 'ar')} الساعة ${formatClock(s.nextOpen.open, 'ar')}.`,
          ),
        );
      }
      break;
    }
    case 'partial': {
      if (s.opensAt) {
        const close = s.regularHours.map((h) => h.close).filter((c) => c > s.opensAt!).sort().pop();
        out = section(
          'facility_status',
          'partial',
          tr(
            lang,
            `**Only in the evening.** ${Name} is closed during the day on ${date} and opens at ${formatClock(s.opensAt)}${close ? `, until ${formatClock(close)}` : ''}.`,
            `**مساءً فقط.** ${name} ${fem ? 'مغلقة' : 'مغلق'} خلال النهار يوم ${date} و${fem ? 'تفتح' : 'يفتح'} الساعة ${formatClock(s.opensAt, 'ar')}${close ? ` حتى ${formatClock(close, 'ar')}` : ''}.`,
          ),
        );
      } else {
        out = section(
          'facility_status',
          'partial',
          tr(
            lang,
            `**Closing early.** ${Name} closes at ${formatClock(s.closesAt!)} on ${date}.`,
            `**إغلاق مبكر.** ${name} ${fem ? 'تغلق' : 'يغلق'} الساعة ${formatClock(s.closesAt!, 'ar')} يوم ${date}.`,
          ),
        );
      }
      break;
    }
    case 'open': {
      out = section(
        'facility_status',
        'yes',
        tr(
          lang,
          `**Yes.** ${Name} is open on ${date}, ${describeHours(s.regularHours, 'en')}.`,
          `**نعم.** ${name} ${fem ? 'مفتوحة' : 'مفتوح'} يوم ${date} ${describeHours(s.regularHours, 'ar')}.`,
        ),
      );
      out.details.push(
        tr(
          lang,
          `No closure for that day is posted on the city website${checked ? ` (checked ${checked})` : ''}.`,
          `لا يوجد إشعار إغلاق لذلك اليوم على موقع البلدية${checked ? ` (آخر تحقق ${checked})` : ''}.`,
        ),
      );
      break;
    }
    case 'closed-season': {
      out = section(
        'facility_status',
        'no',
        tr(lang, `**No.** ${Name} is closed for the season on ${date}.`, `**لا.** ${name} ${fem ? 'مغلقة' : 'مغلق'} خارج الموسم يوم ${date}.`),
      );
      if (s.season?.length) {
        out.details.push(
          tr(lang, `The city publishes hours only for ${s.season.join(' and ')}.`, `تنشر البلدية ساعات العمل للمواسم التالية فقط: ${s.season.join('، ')}.`),
        );
      }
      break;
    }
    case 'closed-regular': {
      out = section(
        'facility_status',
        'no',
        tr(lang, `**No.** ${Name} is not open on ${WEEKDAYS[new Date(`${s.date}T12:00:00Z`).getUTCDay()]}s.`, `**لا.** ${name} لا ${fem ? 'تفتح' : 'يفتح'} ${AR_WEEKDAYS_PLURAL[new Date(`${s.date}T12:00:00Z`).getUTCDay()]}.`),
      );
      if (s.nextOpen) {
        out.details.push(
          tr(
            lang,
            `Next open day: ${formatShortDate(s.nextOpen.date)} from ${formatClock(s.nextOpen.open)}.`,
            `أقرب يوم عمل: ${formatShortDate(s.nextOpen.date, 'ar')} ابتداءً من ${formatClock(s.nextOpen.open, 'ar')}.`,
          ),
        );
      }
      break;
    }
    default: {
      out = section(
        'facility_status',
        'warn',
        tr(lang, `I can't confirm whether ${name} is open on ${date}.`, `لا أستطيع التأكد مما إذا كان ${name} ${fem ? 'مفتوحة' : 'مفتوحًا'} يوم ${date}.`),
      );
      if (s.regularHours.length) {
        out.details.push(tr(lang, `Regular hours that day are ${describeHours(s.regularHours, 'en')}.`, `ساعات العمل المعتادة في ذلك اليوم ${describeHours(s.regularHours, 'ar')}.`));
      }
    }
  }
  for (const q of s.noticeQuotes) out.quotes.push({ text: q.text, source: q.notice });
  out.sources = dedupeSources(s.sources);
  return out;
}

// ---------------------------------------------------------------------------------------------------------

function needsAddressSection(lang: Lang, what: string, whatAr: string): AnswerSection {
  const s = section(
    'needs-address',
    'info',
    tr(lang, `Which address? ${what} depends on the property.`, `ما هو العنوان؟ ${whatAr} يعتمد على العقار.`),
  );
  s.details.push(tr(lang, 'Type the house number and street, for example 40555 Utica Road (City Hall).', 'اكتب رقم المنزل واسم الشارع، مثل 40555 Utica Road (مبنى البلدية).'));
  return s;
}

function errorSection(intent: Intent, lang: Lang, r: ToolResult<unknown>): AnswerSection {
  const s = section(intent, 'error', r.error ? localize(r.error, lang) : tr(lang, 'Something went wrong.', 'حدث خطأ.'));
  s.sources = dedupeSources(r.sources);
  s.warnings = r.warnings;
  return s;
}

export function holidayLabel(id: string | undefined, lang: Lang): string | undefined {
  if (!id) return undefined;
  const h = HOLIDAY_NAMES[id as keyof typeof HOLIDAY_NAMES];
  return h ? h[lang] : undefined;
}

/** Feet in Arabic with the right number agreement: 1 قدم، 2 قدمان، 3 to 10 أقدام، 11 to 99 قدمًا، 100 and up قدم. */
export function feetAr(n: number): string {
  const r = n % 100;
  if (n === 1) return '1 قدم';
  if (n === 2) return '2 قدمان';
  if (r >= 3 && r <= 10 && n < 100) return `${n} أقدام`;
  if (n >= 100 && (r === 0 || r <= 2)) return `${n} قدم`;
  if (r >= 3 && r <= 10) return `${n} أقدام`;
  return `${n} قدمًا`;
}

/** "Monday, Tuesday and Friday", or the Arabic equivalent. */
function listJoin(items: string[], lang: Lang): string {
  if (lang === 'ar') return items.join(' و');
  return items.length <= 2 ? items.join(' and ') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** A holiday name as the city writes it ("Christmas Day"), in the answer's language. */
function cityHolidayName(name: string, lang: Lang): string {
  if (lang === 'en') return name;
  const key = name.trim().toLowerCase().replace(/[’']/g, "'");
  const hit = Object.values(HOLIDAY_NAMES).find((h) => h.en.toLowerCase() === key || h.en.toLowerCase().replace(/ day$/, '') === key.replace(/ day$/, ''));
  return hit ? hit.ar : name;
}

/**
 * The tools speak English, because their output also goes to agents over MCP. An Arabic answer shows their
 * errors and warnings in Arabic; anything not listed here stays in English rather than being guessed at.
 */
type Arabic = string | ((...groups: string[]) => string);
const ARABIC: [RegExp, Arabic][] = [
  [/^I could not find a (.+?) street address in "(.*)"\. Please give the house number and street, for example (.+)\.$/, 'لم أجد عنوانًا في ستيرلنغ هايتس في «$2». اكتب رقم المنزل واسم الشارع، مثل $3.'],
  [
    /^The city's parcel records have no (\d+) on (.+?)\.(?: The closest numbers on that street are (.+)\.)?$/,
    (_m, n, street, near) =>
      `لا يوجد في سجلات العقارات لدى البلدية الرقم ${n} على ${street}.${near ? ` أقرب الأرقام على هذا الشارع هي ${near.replace(/ and /g, ' و')}.` : ''}`,
  ],
  [/^The city's parcel layer did not answer \((.*)\)\.$/, 'طبقة العقارات لدى البلدية لم تستجب ($1).'],
  [/^The city notices could not be loaded\.$/, 'تعذر تحميل إشعارات البلدية.'],
  [/^The city notices could not be loaded, so a closure posted on the city website might be missing\.$/, 'تعذر تحميل إشعارات البلدية، لذلك قد يفوت الإجابةَ إغلاقٌ منشور على موقع البلدية.'],
  [/^The city notices were last checked (\d+) hours ago\.$/, 'آخر تحقق من إشعارات البلدية كان قبل $1 ساعة.'],
  [/^These notice sources failed on the last check: (.+)\.$/, 'لم تستجب مصادر الإشعارات هذه في آخر تحقق: $1.'],
  [/^I don't know a city building called "(.*)"\.$/, 'لا أعرف مبنى تابعًا للبلدية باسم «$1».'],
  [/^The zoning rules could not be loaded\.$/, 'تعذر تحميل قواعد تقسيم المناطق.'],
  [/^I don't have the city's permit rule for "(.*)"\. The city's permit page is (\S+)\.$/, 'لا تتوفر لدي قاعدة البلدية للتصريح الخاص بـ «$1». صفحة التصاريح لدى البلدية هي $2'],
  [/^The city's map server did not answer \((.*)\)\.$/, 'خادم الخرائط لدى البلدية لم يستجب ($1).'],
  [/^The holiday delay list could not be loaded, so holiday changes are not included\.$/, 'تعذر تحميل قائمة تأخيرات العطل، لذلك لا تشمل الإجابة تغييرات العطل.'],
  [/^The zoning map did not answer \((.*)\), so the district comes from the parcel record\.$/, 'خريطة تقسيم المناطق لم تستجب ($1)، لذلك أُخذ التصنيف من سجل العقار.'],
  [/^The zoning map shows (\S+) here while the parcel record says (\S+)\. The map is newer, so this uses \S+\.$/, 'تُظهر خريطة تقسيم المناطق التصنيف $1 هنا بينما يذكر سجل العقار $2. الخريطة أحدث، لذلك تعتمد الإجابة على $1.'],
  [/^This parcel is inside the (.+?) area, where special terms can replace the district's standard yard rules\. The Planning Division can confirm\.$/, 'يقع هذا العقار ضمن منطقة $1، حيث يمكن لشروط خاصة أن تحل محل قواعد الأفنية المعتادة للتصنيف. يمكن لقسم التخطيط التأكيد.'],
];

export function localize(text: string, lang: Lang): string {
  if (lang === 'en') return text;
  for (const [re, ar] of ARABIC) {
    if (!re.test(text)) continue;
    return typeof ar === 'string' ? text.replace(re, ar) : text.replace(re, (...m: string[]) => ar(...m));
  }
  return text;
}

// ---------------------------------------------------------------------------------------------------------

export interface AnswerOptions {
  /** An address typed into the address box, used when the question itself has none. */
  address?: string;
}

export async function answerQuestion(dp: DataProvider, question: string, opts: AnswerOptions = {}): Promise<Answer> {
  const now = dp.now();
  const day = today(dp);
  const streets = await dp.streets();
  const parsed = parseQuestion(question, day, streets);
  const lang = parsed.lang;
  const trace: ToolCallRecord[] = [];
  const sections: AnswerSection[] = [];
  let needsAddress = false;
  const addressText = parsed.address ? `${parsed.address.number} ${titleCaseStreet(parsed.address.street)}` : opts.address?.trim() || null;
  const firstDate = parsed.dates[0];
  const tz = dp.city.timeZone;

  for (const intent of parsed.intents) {
    if (intent === 'facility_status') {
      const ids = parsed.facilities.length ? parsed.facilities : ['city-hall'];
      // Every date asked about ("Thursday and Friday", "this weekend"), up to three.
      const dates = parsed.dates.length ? [...new Set(parsed.dates.map((d) => d.date))].slice(0, 3) : [day];
      for (const id of ids) for (const date of dates) {
        const r = await traced(trace, 'facility_status', { facility: id, date }, () => facilityStatusTool(dp, { facility: id, date }), (x) => `${x.data!.facility.name}: ${x.data!.status} on ${date}`);
        if (!r.ok || !r.data) {
          sections.push(errorSection(intent, lang, r));
          continue;
        }
        const s = facilitySection(r.data, lang, tz);
        s.warnings = r.warnings;
        sections.push(s);
      }
    }

    if (intent === 'notices') {
      const date = firstDate?.date ?? day;
      const r = await traced(trace, 'city_notices', { date }, () => cityNoticesTool(dp, { date }), (x) => `${x.data!.notices.length} notice(s) for ${date}`);
      const list = r.data?.notices ?? [];
      const checked = r.data?.checkedAt ? formatCheckedAt(r.data.checkedAt, tz, lang) : null;
      const s = list.length
        ? section('notices', 'warn', tr(lang, `**${list.length === 1 ? 'One notice' : `${list.length} notices`}** for ${formatLongDate(date)} on the city website.`, `**${list.length === 1 ? 'إشعار واحد' : `${list.length} إشعارات`}** ليوم ${formatLongDate(date, 'ar')} على موقع البلدية.`))
        : section('notices', 'info', tr(lang, `No closures are posted for ${formatLongDate(date)} on the city website${checked ? ` (checked ${checked})` : ''}.`, `لا توجد إغلاقات منشورة ليوم ${formatLongDate(date, 'ar')} على موقع البلدية${checked ? ` (آخر تحقق ${checked})` : ''}.`));
      for (const n of list) s.quotes.push({ text: n.text, source: n.title });
      s.sources = dedupeSources(r.sources);
      s.warnings = r.warnings;
      sections.push(s);
    }

    if (intent === 'trash_pickup') {
      if (!addressText) {
        needsAddress = true;
        sections.push(needsAddressSection(lang, 'Trash day', 'يوم جمع القمامة'));
        continue;
      }
      const holidayMention = parsed.dates.find((d) => d.kind === 'holiday');
      const plainDate = parsed.dates.find((d) => d.kind !== 'holiday');
      const week = parsed.weeks[0];
      const input: Parameters<typeof trashPickupTool>[1] = { address: addressText };
      if (holidayMention) input.holiday = { date: holidayMention.date, name: holidayLabel(holidayMention.holiday, 'en') ?? holidayMention.text };
      if (plainDate) input.date = plainDate.date;
      else if (week) input.date = week.monday;
      const r = await traced(trace, 'trash_pickup', { ...input }, () => trashPickupTool(dp, input), (x) => `${x.data!.address}: ${x.data!.routeDay} route, next ${x.data!.pickup?.date}`);
      if (r.data && r.data.routeWeekday === null) {
        // The address is known but the city's district map is unreachable: say so, and still give this
        // year's holiday rule for every route.
        const d = r.data;
        const s = section(
          'trash_pickup',
          'warn',
          tr(
            lang,
            `I found ${d.address}, but the city's collection map is not answering right now, so I can't tell its pickup day.`,
            `وجدت ${d.address}، لكن خريطة الجمع لدى البلدية لا تستجيب الآن، لذلك لا أستطيع معرفة يوم الجمع.`,
          ),
        );
        const hd = d.holiday?.delay;
        if (d.holiday && hd) {
          const hName = holidayLabel(holidayMention?.holiday, lang) ?? d.holiday.name;
          const hDate = formatLongDate(d.holiday.date, lang);
          const monday = mondayOf(d.holiday.date);
          const movedTo = (w: number) => addDays(dayInWeek(monday, w), 1);
          const days = [...hd.affectedWeekdays].sort((a, b) => a - b);
          if (days.length >= 5) {
            s.details.push(
              tr(
                lang,
                `${hName} (${hDate}) delays every pickup that week by one day, from Monday routes on **${formatShortDate(movedTo(1))}** to Friday routes on **${formatShortDate(movedTo(5))}**.`,
                `${hName} (${hDate}) يؤخر كل أيام الجمع في ذلك الأسبوع يومًا واحدًا، من جمع يوم الاثنين الذي ينتقل إلى **${formatShortDate(movedTo(1), 'ar')}** حتى جمع يوم الجمعة الذي ينتقل إلى **${formatShortDate(movedTo(5), 'ar')}**.`,
              ),
            );
          } else {
            // Where each delayed route goes that week, so a resident who knows their day can read it off.
            const moves = days.map((w) =>
              tr(lang, `${dayName(w, 'en')} routes move to **${formatShortDate(movedTo(w))}**`, `ينتقل جمع يوم ${dayName(w, 'ar')} إلى **${formatShortDate(movedTo(w), 'ar')}**`),
            );
            s.details.push(
              tr(
                lang,
                `${hName} (${hDate}) delays only ${listJoin(days.map((w) => dayName(w, 'en')), 'en')} pickups this year, so ${listJoin(moves, 'en')}, and every other day keeps its usual pickup.`,
                `${hName} (${hDate}) يؤخر الجمع يوم ${listJoin(days.map((w) => dayName(w, 'ar')), 'ar')} فقط هذا العام، ف${moves.join('، و')}، وتبقى بقية الأيام على موعدها المعتاد.`,
              ),
            );
          }
          s.quotes.push({ text: `${hd.holiday}: ${hd.ruleVerbatim}`, source: tr(lang, 'City refuse collection delays', 'تأخيرات جمع القمامة لدى البلدية') });
        } else if (d.holiday) {
          s.details.push(tr(lang, `The city's delay list has no change for ${d.holiday.name}.`, `قائمة التأخيرات لدى البلدية لا تتضمن تغييرًا بسبب ${d.holiday.name}.`));
        } else {
          for (const x of d.upcomingDelays) {
            const affected = listJoin(x.affectedWeekdays.map((w) => dayName(w, lang)), lang);
            s.details.push(
              x.affectedWeekdays.length >= 5
                ? tr(lang, `Coming up: ${x.holiday} (${formatLongDate(x.date)}) moves every pickup one day later that week.`, `قريبًا: ${cityHolidayName(x.holiday, 'ar')} (${formatLongDate(x.date, 'ar')}) يؤخر كل أيام الجمع يومًا واحدًا في ذلك الأسبوع.`)
                : tr(lang, `Coming up: ${x.holiday} (${formatLongDate(x.date)}) delays only ${affected} pickups by one day.`, `قريبًا: ${cityHolidayName(x.holiday, 'ar')} (${formatLongDate(x.date, 'ar')}) يؤخر الجمع يوم ${affected} فقط يومًا واحدًا.`),
            );
          }
        }
        s.links.push({ title: tr(lang, "The city's Find My Trash Collection Day map", 'خريطة البلدية لمعرفة يوم الجمع'), url: dp.city.endpoints.trashLookupApp });
        s.sources = dedupeSources(r.sources);
        s.warnings = r.warnings;
        sections.push(s);
        continue;
      }
      if (!r.ok || !r.data || r.data.routeWeekday === null || !r.data.pickup) {
        sections.push(errorSection(intent, lang, r));
        continue;
      }
      const d = { ...r.data, routeWeekday: r.data.routeWeekday, pickup: r.data.pickup };
      const route = dayName(d.routeWeekday, lang);
      const s = section(
        'trash_pickup',
        'info',
        tr(lang, `**${route}.** Trash at ${d.address} is picked up on ${route}s.`, `**${route}.** تُجمع القمامة في ${d.address} يوم ${route} من كل أسبوع.`),
      );
      if (d.holiday && d.holiday.pickup) {
        const hp = d.holiday.pickup;
        const hName = holidayLabel(holidayMention?.holiday, lang) ?? d.holiday.name;
        const hDate = formatLongDate(d.holiday.date, lang);
        if (d.holiday.delay) {
          const moved = hp.delay;
          const affected = listJoin(d.holiday.delay.affectedWeekdays.map((w) => dayName(w, lang)), lang);
          s.details.push(
            tr(
              lang,
              `${hName} (${hDate}) delays ${affected} pickups by one day this year.`,
              `${hName} (${hDate}) يؤخر الجمع يوم ${affected} يومًا واحدًا هذا العام.`,
            ),
          );
          s.details.push(
            moved
              ? tr(lang, `Your ${route} pickup that week moves to **${formatShortDate(hp.date)}**.`, `يُنقل جمعك ليوم ${route} في ذلك الأسبوع إلى **${formatShortDate(hp.date, 'ar')}**.`)
              : tr(lang, `Your pickup day is ${route}, so that week it stays on **${formatShortDate(hp.date)}**.`, `يوم الجمع لديك هو ${route}، لذلك يبقى في ذلك الأسبوع يوم **${formatShortDate(hp.date, 'ar')}**.`),
          );
          s.quotes.push({ text: `${d.holiday.delay.holiday}: ${d.holiday.delay.ruleVerbatim}`, source: tr(lang, 'City refuse collection delays', 'تأخيرات جمع القمامة لدى البلدية') });
        } else {
          s.details.push(
            tr(
              lang,
              `The city's holiday delay list has no change for ${hName} (${hDate}), so pickup that week stays on **${formatShortDate(hp.date)}**.`,
              `قائمة التأخيرات لدى البلدية لا تتضمن تغييرًا بسبب ${hName} (${hDate})، لذلك يبقى الجمع في ذلك الأسبوع يوم **${formatShortDate(hp.date, 'ar')}**.`,
            ),
          );
        }
      } else {
        // A week whose pickup day has already passed gets the next pickup as well.
        const p = d.next ?? d.pickup;
        if (d.next) {
          s.details.push(
            tr(
              lang,
              `${week?.which === 'this' ? 'This' : 'That'} week's pickup was on **${formatShortDate(d.pickup.date)}**, which has passed.`,
              `كان الجمع ${week?.which === 'this' ? 'هذا الأسبوع' : 'في ذلك الأسبوع'} يوم **${formatShortDate(d.pickup.date, 'ar')}**، وقد مضى.`,
            ),
          );
        }
        if (p.delay) {
          s.tone = 'warn';
          s.details.push(
            tr(
              lang,
              `Next pickup: **${formatShortDate(p.date)}**, one day late because of ${p.delay.holiday}.`,
              `الجمع القادم: **${formatShortDate(p.date, 'ar')}**، متأخر يومًا واحدًا بسبب ${cityHolidayName(p.delay.holiday, 'ar')}.`,
            ),
          );
          s.quotes.push({ text: `${p.delay.holiday}: ${p.delay.ruleVerbatim}`, source: tr(lang, 'City refuse collection delays', 'تأخيرات جمع القمامة لدى البلدية') });
        } else {
          s.details.push(tr(lang, `Next pickup: **${formatShortDate(p.date)}**.`, `الجمع القادم: **${formatShortDate(p.date, 'ar')}**.`));
        }
        const others = d.upcomingDelays.filter((x) => x !== p.delay);
        for (const x of others) {
          const affected = x.affectedWeekdays.includes(d.routeWeekday);
          s.details.push(
            affected
              ? tr(lang, `Coming up: ${x.holiday} moves your ${route} pickup one day later that week.`, `قريبًا: ${cityHolidayName(x.holiday, 'ar')} يؤخر جمعك ليوم ${route} يومًا واحدًا في ذلك الأسبوع.`)
              : tr(lang, `Coming up: ${x.holiday} does not change ${route} pickups (${x.ruleVerbatim}).`, `قريبًا: ${cityHolidayName(x.holiday, 'ar')} لا يغير الجمع يوم ${route}.`),
          );
        }
      }
      s.details.push(
        tr(
          lang,
          'Carts may go out after 1 p.m. the day before and must be at the curb by 7 a.m.',
          'يمكن وضع الحاويات بعد الساعة 1 ظهرًا في اليوم السابق، ويجب أن تكون على الرصيف قبل الساعة 7 صباحًا.',
        ),
      );
      if (d.via === 'live') s.warnings.push(tr(lang, "Read live from the city's map server.", 'قُرئ مباشرة من خادم الخرائط لدى البلدية.'));
      s.sources = dedupeSources(r.sources);
      s.warnings.push(...r.warnings);
      sections.push(s);
    }

    if (intent === 'deck_setback' || intent === 'zoning') {
      if (!addressText) {
        needsAddress = true;
        sections.push(needsAddressSection(lang, intent === 'zoning' ? 'Zoning' : 'The distance', intent === 'zoning' ? 'التصنيف' : 'المسافة'));
        continue;
      }
    }

    if (intent === 'deck_setback' && addressText) {
      const r = await traced(trace, 'deck_rules', { address: addressText }, () => deckRulesTool(dp, { address: addressText }), (x) =>
        x.data!.outcome.kind === 'ok' ? `${x.data!.address}: ${x.data!.district}, deck ≥ ${x.data!.outcome.answer.minFromRearLotLineFt} ft from rear lot line` : `${x.data!.address}: ${x.data!.outcome.kind}`,
      );
      if (!r.ok || !r.data) {
        sections.push(errorSection(intent, lang, r));
        continue;
      }
      const d = r.data;
      const o = d.outcome;
      let s: AnswerSection;
      if (o.kind === 'ok') {
        const a = o.answer;
        s = section(
          'deck_setback',
          'info',
          tr(
            lang,
            `**${a.minFromRearLotLineFt} feet.** At ${d.address} (zoned ${a.district}), a deck can come within ${a.minFromRearLotLineFt} feet of the rear lot line.`,
            `**${feetAr(a.minFromRearLotLineFt)}.** في ${d.address} (التصنيف ${a.district})، يمكن أن يقترب السطح الخشبي (Deck) حتى ${feetAr(a.minFromRearLotLineFt)} من خط الملكية الخلفي.`,
          ),
        );
        s.details.push(
          tr(
            lang,
            `${a.district} requires a ${a.rearYardFt} foot rear yard, and Section 28.10 lets a decorative deck project up to ${a.maxProjectionFt} feet into it, which leaves ${a.minFromRearLotLineFt} feet.`,
            `يشترط التصنيف ${a.district} فناءً خلفيًا بعمق ${feetAr(a.rearYardFt)}، وتسمح المادة 28.10 بأن يمتد السطح الخشبي حتى ${feetAr(a.maxProjectionFt)} داخل هذا الفناء، فيبقى ${feetAr(a.minFromRearLotLineFt)}.`,
          ),
        );
        // A district exception (such as two sections that disagree) changes the number, so it goes first.
        const caveats = lang === 'ar' && a.caveatsAr.length === a.caveats.length ? a.caveatsAr : a.caveats;
        for (const c of caveats) {
          s.tone = 'warn';
          s.warnings.push(c);
        }
        if (a.conditions.length) {
          s.details.push(tr(lang, 'Section 28.10.C also requires that:', 'وتشترط المادة 28.10.C أيضًا ما يلي (بالإنجليزية كما في القانون):'));
          for (const c of a.conditions) s.details.push(`• ${c}`);
        }
        if (a.notes.length && lang === 'en') {
          s.details.push('Before you build, check:');
          for (const n of a.notes) s.details.push(`• ${n}`);
        } else if (a.notes.length) {
          s.details.push('قبل البناء تحقق من: حقوق الارتفاق (Easements) في الجزء الخلفي من العقار، فقد تكون أعرض من هذه المسافة، وكون العقار على زاوية شارعين، وأي قيود في صك الملكية أو لدى جمعية السكان.');
        }
      } else if (o.kind === 'no-district') {
        s = section(
          'deck_setback',
          'warn',
          tr(
            lang,
            `The city's parcel layer has no zoning district for ${d.address}, so I can't compute the distance.`,
            `لا تحتوي طبقة العقارات لدى البلدية على تصنيف لـ ${d.address}، لذلك لا أستطيع حساب المسافة.`,
          ),
        );
        s.details.push(
          tr(
            lang,
            'This is common for condominium units, where the master deed and the association also set rules. The Building Division can confirm.',
            'هذا شائع في الشقق المملوكة (Condominium)، حيث يضع صك الملكية الرئيسي والجمعية قواعد إضافية. يمكن لقسم البناء التأكيد.',
          ),
        );
      } else {
        s = section(
          'deck_setback',
          'warn',
          tr(
            lang,
            `${d.address} is zoned ${o.district}, and I don't have that district's rear yard rule on file.`,
            `${d.address} مصنف ${o.district}، ولا تتوفر لدي قاعدة الفناء الخلفي لهذا التصنيف.`,
          ),
        );
      }
      if (d.permit && d.permit.required !== 'no' && !parsed.intents.includes('permit')) {
        s.details.push(
          tr(lang, `A deck also needs a building permit. ${d.permit.summary}`, `يحتاج السطح الخشبي أيضًا إلى تصريح بناء. ${d.permit.summaryAr ?? ''}`.trim()),
        );
        s.links.push(...d.permit.documents);
      }
      s.sources = dedupeSources(r.sources);
      s.warnings = [...s.warnings, ...r.warnings];
      sections.push(s);
    }

    if (intent === 'zoning' && addressText) {
      const r = await traced(trace, 'zoning_lookup', { address: addressText }, () => zoningTool(dp, { address: addressText }), (x) => `${x.data!.address}: ${x.data!.district ?? 'no district'}`);
      if (!r.ok || !r.data) {
        sections.push(errorSection(intent, lang, r));
        continue;
      }
      const d = r.data;
      const s = d.district
        ? section('zoning', 'info', tr(lang, `**${d.district}.** ${d.address} is zoned ${d.district}${d.rules?.name ? ` (${d.rules.name})` : ''}.`, `**${d.district}.** ${d.address} مصنف ${d.district}${d.rules?.name ? ` (${d.rules.name})` : ''}.`))
        : section('zoning', 'warn', tr(lang, `The city's parcel layer has no zoning district for ${d.address}.`, `لا تحتوي طبقة العقارات لدى البلدية على تصنيف لـ ${d.address}.`));
      const rl = d.rules;
      if (rl) {
        const rows: [string, string, number | undefined][] = [
          ['Front yard', 'الفناء الأمامي', rl.frontYardFt],
          ['Side yard (least one)', 'الفناء الجانبي (الأصغر)', rl.sideYardLeastFt],
          ['Side yards (total of two)', 'مجموع الفناءين الجانبيين', rl.sideYardTotalFt],
          ['Rear yard', 'الفناء الخلفي', rl.rearYardFt],
          ['Maximum height', 'الارتفاع الأقصى', rl.maxHeightFt],
        ];
        for (const [en, ar, v] of rows) if (typeof v === 'number') s.details.push(tr(lang, `${en}: ${v} feet`, `${ar}: ${feetAr(v)}`));
      }
      s.sources = dedupeSources(r.sources);
      s.warnings = r.warnings;
      sections.push(s);
    }

    if (intent === 'permit' && parsed.project) {
      const project = parsed.project;
      const r = await traced(trace, 'permit_requirements', { project }, () => permitTool(dp, { project }), (x) => `${project}: ${x.data!.required}`);
      if (!r.ok || !r.data) {
        sections.push(errorSection(intent, lang, r));
        continue;
      }
      const d = r.data;
      const word: Record<string, [string, string]> = {
        deck: ['A deck', 'السطح الخشبي (Deck)'],
        fence: ['A fence', 'السياج'],
        shed: ['A shed', 'المخزن الخارجي (Shed)'],
        pool: ['A pool', 'المسبح'],
        driveway: ['A driveway', 'ممر السيارات'],
        roof: ['A new roof', 'السقف الجديد'],
      };
      const [en, ar] = word[project] ?? [project, project];
      const s =
        d.required === 'yes'
          ? section('permit', 'yes', tr(lang, `**Yes.** ${en} needs a permit in ${dp.city.shortName}.`, `**نعم.** يحتاج ${ar} إلى تصريح في ${dp.city.shortName}.`))
          : d.required === 'no'
            ? section('permit', 'no', tr(lang, `**No permit needed.**`, `**لا يحتاج إلى تصريح.**`))
            : section('permit', 'info', tr(lang, `**It depends.**`, `**يعتمد ذلك.**`));
      s.details.push(lang === 'ar' ? d.summaryAr ?? '' : d.summary);
      if (d.conditions && lang === 'en') s.details.push(d.conditions);
      s.details = s.details.filter(Boolean);
      s.links.push(...d.documents);
      s.sources = dedupeSources(r.sources);
      sections.push(s);
    }
  }

  if (!sections.length) {
    const s = section(
      'unsupported',
      'info',
      tr(
        lang,
        'This demo answers a few kinds of questions: whether a city building is open on a date and what the city has announced, your trash day and holiday changes, how your property is zoned, how close a deck can be to your property line, and whether a project needs a permit.',
        'يجيب هذا النموذج عن أنواع محددة من الأسئلة: هل مبنى تابع للبلدية مفتوح في تاريخ معين وما أعلنته البلدية، ويوم جمع القمامة وتغييرات العطل، وتصنيف عقارك، وأقرب مسافة يمكن أن يصل إليها السطح الخشبي من حدود العقار، وهل يحتاج مشروع ما إلى تصريح.',
      ),
    );
    s.details.push(tr(lang, 'Try one of the example questions.', 'جرّب أحد الأسئلة المقترحة.'));
    sections.push(s);
  }

  // A sentence that ends on "a.m." or "p.m." already has its period.
  const tidy = (t: string) => t.replace(/([ap])\.m\.\./g, '$1.m.');
  for (const s of sections) {
    s.headline = tidy(s.headline);
    s.details = s.details.map(tidy);
    s.warnings = [...new Set(s.warnings.map((w) => localize(w, lang)))];
  }

  return { question, lang, askedAt: now.toISOString(), today: ymdInZone(now, tz), parsed, sections, needsAddress, trace };
}
