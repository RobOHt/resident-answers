/**
 * Turns the cited research in data/research into the files the app reads:
 *   web/public/data/facilities.json  regular hours (with seasons) and published holiday closures
 *   web/public/data/ordinance.json   zoning district yards and the Section 28.10 deck rule
 *   web/public/data/permits.json     which home projects need a permit, with the city's documents
 * Run with `npx tsx src/refresh/build-curated.ts`. Every value keeps the source URL and quote it came from.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FACILITY_LEXICON } from '../core/facilities';
import { clipQuote } from '../core/text';
import type { FacilitiesFile, Facility, FacilityHours, HolidayClosure, OrdinanceFile, PermitRule, PermitsFile } from '../core/types';
import { ROOT, writeData } from './http';

const RESEARCH = join(ROOT, 'data', 'research');
const DAY: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/**
 * The city publishes seasons by holiday ("Labor Day to Memorial Day"). These are the dates of the current cycle,
 * Labor Day 2026 (7 September) to Memorial Day 2027 (31 May) and on to Labor Day 2027 (6 September).
 */
export function seasonRange(season: string | undefined): { from?: string; to?: string } | null {
  if (!season) return {};
  const s = season.toLowerCase();
  if (/labor day (?:to|through|-) memorial day/.test(s)) return { from: '2026-09-07', to: '2027-05-30' };
  if (/memorial day (?:to|through|-) labor day/.test(s)) return { from: '2027-05-31', to: '2027-09-06' };
  if (/labor day (?:to|through|-) october/.test(s)) return { from: '2027-09-07', to: '2027-10-31' };
  return null;
}

interface ResearchHours {
  days: string[];
  open: string;
  close: string;
  note?: string;
  season?: string;
}

interface ResearchFacility {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  hours: ResearchHours[];
  source?: { url: string; quote?: string };
}

function pickHours(f: ResearchFacility): FacilityHours[] {
  const hasBuilding = f.hours.some((h) => /building/i.test(h.note ?? ''));
  const out: FacilityHours[] = [];
  for (const h of f.hours) {
    if (!h.open || !h.close) continue;
    const note = h.note ?? '';
    // A building's own hours answer "is it open"; office and telephone hours are a different question.
    if (hasBuilding && /business office/i.test(note)) continue;
    if (/telephone/i.test(note)) continue;
    const range = seasonRange(h.season);
    if (range === null) throw new Error(`Unknown season "${h.season}" for ${f.id}`);
    out.push({
      days: h.days.map((d) => DAY[d]),
      open: h.open,
      close: h.close,
      ...(note && !/^building hours$/i.test(note) ? { note } : {}),
      ...(h.season ? { season: h.season } : {}),
      ...range,
    });
  }
  return out;
}

function buildFacilities(): FacilitiesFile {
  const r = JSON.parse(readFileSync(join(RESEARCH, 'facilities-findings.json'), 'utf8')) as {
    retrieved: string;
    facilities: ResearchFacility[];
    holiday_closures: { date: string; name: string; facilities: string[]; source: { url: string; quote?: string } }[];
  };
  const known = new Set(FACILITY_LEXICON.map((f) => f.id));
  const facilities: Facility[] = [];
  for (const lex of FACILITY_LEXICON) {
    const rf = r.facilities.find((f) => f.id === lex.id);
    if (!rf) throw new Error(`No research for ${lex.id}`);
    facilities.push({
      id: lex.id,
      name: lex.name,
      nameAr: lex.nameAr,
      aliases: lex.aliases,
      aliasesAr: lex.aliasesAr,
      address: rf.address,
      phone: rf.phone,
      hours: pickHours(rf),
      source: rf.source ? { kind: 'page', title: `${lex.name} hours on sterlingheights.gov`, url: rf.source.url, quote: clipQuote(rf.source.quote), checkedAt: r.retrieved } : undefined,
    });
  }
  const holidayClosures: HolidayClosure[] = r.holiday_closures
    .map((h) => ({
      date: h.date,
      name: h.name,
      facilities: h.facilities.filter((id) => known.has(id)),
      source: { kind: 'schedule' as const, title: h.name, url: h.source.url, quote: clipQuote(h.source.quote), checkedAt: r.retrieved },
    }))
    .filter((h) => h.facilities.length > 0);
  return { city: 'sterling-heights', retrieved: r.retrieved, facilities, holidayClosures };
}

// ---------------------------------------------------------------------------------------------------------
// Ordinance: yards per district, the Section 28.10.C deck rule, and the caveats the research found.

interface ResearchDistrict {
  front_yard_ft: number | null;
  side_yard_least_ft: number | null;
  side_yard_total_ft: number | null;
  rear_yard_ft: number | null;
  max_height_ft: number | null;
  max_height_stories: number | null;
  min_lot_area_sqft: number | null;
  min_lot_width_ft: number | null;
  footnotes: { id: string; text: string }[];
  source: { section: string; url: string; quote: string };
}

const DISTRICT_NAMES: Record<string, string> = {
  'R-60': 'One Family Residential',
  'R-70': 'One Family Residential',
  'R-80': 'One Family Residential',
  'R-90': 'One Family Residential',
  'R-100': 'One Family Residential',
  'R-2': 'Two Family Residential',
  'RM-1': 'Multiple Family Residential',
  'RM-2': 'Multiple Family Residential',
  'RM-3': 'Multiple Family Residential (High Rise)',
  MHP: 'Mobile Home Park',
};

const REAR_ROW_QUOTE = 'Sec. 3.04.A table (R-100 | R-90 | R-80 | R-70 | R-60): "c. Rear: | 40 | 35 | 35 | 35 | 35"';

/** Caveats the ordinance research found, shown with the deck answer for that district. */
const DISTRICT_CAVEATS: Record<string, string[]> = {
  'R-100': [
    'Section 3.04 sets a 40 foot rear yard here, but the Schedule of Regulations in Section 33.05 lists 35 feet, which would allow a deck within 20 feet. The Building Division can say which one it applies.',
    'The rear yard may be reduced by five feet where the rear lot line abuts a private open space at least 20 feet deep that is part of the development (Section 3.04, note 11).',
  ],
  'R-90': ['The rear yard may be reduced by five feet where the rear lot line abuts a private open space at least 20 feet deep that is part of the development (Section 3.04, note 11).'],
  'RM-1': ['Multiple family yards apply to the edge of the whole development, and many units are condominiums whose site plan and master deed set the deck limits.'],
  'RM-2': ['Multiple family yards apply to the edge of the whole development, and many units are condominiums whose site plan and master deed set the deck limits.'],
};

const NOTE_11_AR = 'يمكن تقليل الفناء الخلفي خمسة أقدام إذا كان خط الملكية الخلفي ملاصقًا لمساحة مفتوحة خاصة بعمق 20 قدمًا على الأقل ضمن المشروع السكني (المادة 3.04، الملاحظة 11).';
const MULTIPLE_FAMILY_AR = 'في المجمعات متعددة الأسر تُطبق الأفنية على حدود المشروع كله، وكثير من الوحدات شقق مملوكة (Condominium) يحدد مخططها وصك ملكيتها الرئيسي حدود السطح الخشبي.';
const DISTRICT_CAVEATS_AR: Record<string, string[]> = {
  'R-100': [
    'تحدد المادة 3.04 فناءً خلفيًا بعمق 40 قدمًا هنا، لكن جدول الأنظمة في المادة 33.05 يذكر 35 قدمًا، وهذا يسمح بسطح خشبي حتى 20 قدمًا من الخط. يمكن لقسم البناء أن يحدد أيهما يطبق.',
    NOTE_11_AR,
  ],
  'R-90': [NOTE_11_AR],
  'RM-1': [MULTIPLE_FAMILY_AR],
  'RM-2': [MULTIPLE_FAMILY_AR],
};

/** Notes that apply to every deck answer. */
const DECK_NOTES = [
  'A deck may not sit in any easement. Rear utility easements are normally 6 feet on each lot, and lots that back onto a major or secondary road also carry a non-access easement of at least 20 feet, which can keep a deck farther from the line than the zoning number (Subdivision Regulations 4.02.D.1 and 4.03.B.4).',
  'A corner lot has two front yards, and Section 28.10.C only covers the rear yard.',
  'Subdivision deed restrictions or an association can be stricter than the ordinance.',
];

const DECK_CONDITIONS = [
  'The deck does not encroach into any easement.',
  'The deck conforms with applicable side yard setback requirements.',
  'The deck is located not less than ten feet from any detached accessory building.',
  'Any additional structure attached to the deck, such as a gazebo or sauna, shall be located at least ten feet from the principal residential structure.',
  'The deck and all other appurtenant facilities shall conform with any applicable codes and ordinances.',
];

function buildOrdinance(): OrdinanceFile {
  const r = JSON.parse(readFileSync(join(RESEARCH, 'ordinance-findings.json'), 'utf8')) as {
    retrieved: string;
    districts: Record<string, ResearchDistrict>;
    projections: { section: string; url: string; text_verbatim: string };
  };
  // The research gives the day each page was read, not the time, so only the day is kept.
  const checkedAt: string = r.retrieved;
  const districts: OrdinanceFile['districts'] = {};
  for (const [code, d] of Object.entries(r.districts)) {
    const num = (v: number | null) => (typeof v === 'number' ? v : undefined);
    const quote = /^R-(60|70|80|90|100)$/.test(code) ? REAR_ROW_QUOTE : clipQuote(d.source.quote, 280)!;
    districts[code] = {
      code,
      name: DISTRICT_NAMES[code],
      frontYardFt: num(d.front_yard_ft),
      sideYardLeastFt: num(d.side_yard_least_ft),
      sideYardTotalFt: num(d.side_yard_total_ft),
      rearYardFt: num(d.rear_yard_ft),
      maxHeightFt: num(d.max_height_ft),
      maxHeightStories: num(d.max_height_stories),
      minLotAreaSqft: num(d.min_lot_area_sqft),
      minLotWidthFt: num(d.min_lot_width_ft),
      footnotes: d.footnotes.map((f) => ({ id: f.id, text: f.text })),
      caveats: DISTRICT_CAVEATS[code] ?? [],
      caveatsAr: DISTRICT_CAVEATS_AR[code] ?? [],
      source: { kind: 'ordinance', title: `Zoning Ordinance Section ${d.source.section} (${code})`, url: d.source.url, quote, checkedAt },
    };
  }
  const c = r.projections.text_verbatim.match(/C\. A decorative deck[\s\S]*?(?=\nD\.|$)/)?.[0] ?? '';
  if (!/not more than 15 feet into the required rear yard/.test(c)) throw new Error('Section 28.10.C text changed; check the 15 foot rule');
  return {
    city: 'sterling-heights',
    retrieved: r.retrieved,
    districts,
    deck: {
      maxRearProjectionFt: 15,
      conditions: DECK_CONDITIONS,
      source: { kind: 'ordinance', title: 'Zoning Ordinance Section 28.10.C (decks)', url: r.projections.url, quote: c.split('\n')[0], checkedAt },
    },
    notes: DECK_NOTES,
  };
}

// ---------------------------------------------------------------------------------------------------------
// Permits: which home projects need one, written from the research's quotes, in English and Arabic.

const DOCS = {
  deckPacket: { title: 'Deck Permit Packet', url: 'https://www.sterlingheights.gov/DocumentCenter/View/11116/Deck-Packet' },
  deckGuide: { title: 'Deck Construction Guide', url: 'https://www.sterlingheights.gov/DocumentCenter/View/10459/Deck-Brochure' },
  fencePacket: { title: 'Fence Packet', url: 'https://www.sterlingheights.gov/DocumentCenter/View/11117/Fence-Packet' },
  fenceApp: { title: 'Fence Permit Application', url: 'https://www.sterlingheights.gov/DocumentCenter/View/29/Fence-Permit-Application-' },
  shedPacket: { title: 'Shed Packet', url: 'https://www.sterlingheights.gov/DocumentCenter/View/11119/Shed-Packet' },
  poolPacket: { title: 'Pool Packet', url: 'https://www.sterlingheights.gov/DocumentCenter/View/11118/Pool-Packet' },
  concretePacket: { title: 'Concrete Packet', url: 'https://www.sterlingheights.gov/DocumentCenter/View/11115/Concrete-Packet' },
  building: { title: 'Building Division page', url: 'https://www.sterlingheights.gov/150/Building' },
};

const PERMIT_TEXT: Record<string, { summary: string; summaryAr: string; conditions?: string; docs: { title: string; url: string }[] }> = {
  deck: {
    summary: 'The city reviews it against the zoning rules too. Its fee table lists a $56 application fee plus $78 for a deck, and inspections of the post holes and ledger board, the open framing, and the finished deck.',
    summaryAr: 'تراجع البلدية الطلب وفق قواعد التنظيم أيضًا. تبلغ رسوم الطلب 56 دولارًا إضافة إلى 78 دولارًا للسطح الخشبي، مع فحوصات للحفر والعارضة، ثم الهيكل المكشوف، ثم السطح بعد الانتهاء.',
    conditions: 'No exemption for small or low decks appears in the city’s deck packet, deck guide or Building pages.',
    docs: [DOCS.deckPacket, DOCS.deckGuide],
  },
  fence: {
    summary: 'Every fence needs a city fence permit. The 2026 fee is $46 for wood, metal, wire or PVC and $134 for masonry, and the application needs a plot plan showing the fence lengths and distances to the lot lines.',
    summaryAr: 'يحتاج كل سياج إلى تصريح من البلدية. الرسوم لعام 2026 هي 46 دولارًا للخشب أو المعدن أو الأسلاك أو PVC، و134 دولارًا للبناء الحجري، ويجب إرفاق مخطط يبين أطوال السياج وبعده عن حدود العقار.',
    docs: [DOCS.fencePacket, DOCS.fenceApp],
  },
  shed: {
    summary: 'A shed of 50 square feet or smaller needs no permit, although the location rules still apply. A larger shed needs a building permit and a concrete pad with a rat wall, and one over 200 square feet also needs construction drawings.',
    summaryAr: 'المخزن الخارجي بمساحة 50 قدمًا مربعًا أو أقل لا يحتاج إلى تصريح، مع بقاء قواعد الموقع سارية. المخزن الأكبر يحتاج إلى تصريح بناء وقاعدة خرسانية، وما يزيد على 200 قدم مربع يحتاج أيضًا إلى رسومات إنشائية.',
    docs: [DOCS.shedPacket],
  },
  pool: {
    summary: 'Pools and hot tubs with walls over 24 inches need a building permit, plus an electrical permit for wiring and a mechanical permit for a heater. The fee is $78 above ground or $160 in ground, plus the $56 application fee.',
    summaryAr: 'المسابح وأحواض المياه الساخنة التي يزيد ارتفاع جدرانها على 24 بوصة تحتاج إلى تصريح بناء، إضافة إلى تصريح كهرباء للتمديدات وتصريح ميكانيكي للسخان. الرسوم 78 دولارًا للمسبح فوق الأرض أو 160 دولارًا للمسبح الأرضي، إضافة إلى رسوم الطلب البالغة 56 دولارًا.',
    conditions: 'The city’s guide does not say outright that shallower pools are exempt.',
    docs: [DOCS.poolPacket],
  },
  driveway: {
    summary: 'Installing or changing a driveway, approach or public sidewalk needs a permit, and all concrete work gets a plan review. Paving may cover at most 45% of the front yard.',
    summaryAr: 'إنشاء ممر السيارات أو تعديله أو مدخله أو الرصيف العام يحتاج إلى تصريح، وتخضع جميع أعمال الخرسانة لمراجعة المخطط. ولا يجوز أن تغطي الأرضيات المرصوفة أكثر من 45% من الفناء الأمامي.',
    docs: [DOCS.concretePacket],
  },
  roof: {
    summary: 'A permit is needed for a full tear-off or for adding a second layer, and no more than two layers of roofing are allowed.',
    summaryAr: 'يلزم تصريح لإزالة السقف القديم بالكامل أو لإضافة طبقة ثانية، ولا يُسمح بأكثر من طبقتين من مواد السقف.',
    docs: [DOCS.building],
  },
};

function buildPermits(): PermitsFile {
  const r = JSON.parse(readFileSync(join(RESEARCH, 'ordinance-findings.json'), 'utf8')) as {
    retrieved: string;
    permits: Record<string, { required: string; sources?: { url: string; quote?: string }[] }>;
  };
  // The research gives the day each page was read, not the time, so only the day is kept.
  const checkedAt: string = r.retrieved;
  const rules: PermitRule[] = [];
  for (const [project, text] of Object.entries(PERMIT_TEXT)) {
    const p = r.permits[project];
    if (!p) throw new Error(`No permit research for ${project}`);
    rules.push({
      project,
      required: (['yes', 'no', 'conditional'].includes(p.required) ? p.required : 'unknown') as PermitRule['required'],
      summary: text.summary,
      summaryAr: text.summaryAr,
      conditions: text.conditions,
      documents: text.docs,
      sources: (p.sources ?? []).slice(0, 2).map((s, i) => ({
        kind: 'document' as const,
        title: i === 0 ? `${project[0].toUpperCase()}${project.slice(1)} permit rules (city document)` : `${project[0].toUpperCase()}${project.slice(1)} fees and inspections`,
        url: s.url,
        quote: clipQuote(s.quote, 280),
        checkedAt,
      })),
    });
  }
  return { city: 'sterling-heights', checkedAt, url: 'https://www.sterlingheights.gov/1998/Homeowner-Permit-Packets', rules };
}

function main() {
  const f = buildFacilities();
  writeData('facilities.json', f, []);
  console.log(`facilities.json: ${f.facilities.length} facilities, ${f.holidayClosures.length} holiday closures`);
  for (const x of f.facilities) console.log(`  ${x.id}: ${x.hours.map((h) => `${h.days.join('')} ${h.open}-${h.close}${h.from ? ` [${h.from}..${h.to}]` : ''}`).join('; ')}`);
  if (existsSync(join(RESEARCH, 'ordinance-findings.json'))) {
    const o = buildOrdinance();
    writeData('ordinance.json', o, []);
    console.log(`ordinance.json: ${Object.keys(o.districts).length} districts`);
    for (const d of Object.values(o.districts)) console.log(`  ${d.code}: rear ${d.rearYardFt ?? '-'} ft, side ${d.sideYardLeastFt ?? '-'}/${d.sideYardTotalFt ?? '-'} ft, deck ${typeof d.rearYardFt === 'number' ? d.rearYardFt - 15 : '-'} ft`);
    const p = buildPermits();
    writeData('permits.json', p, []);
    console.log(`permits.json: ${p.rules.map((x) => `${x.project}=${x.required}`).join(', ')}`);
  }
}

main();
