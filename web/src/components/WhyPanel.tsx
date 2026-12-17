import type { Lang } from '../../../src/core/types';
import { s } from '../strings';

interface Row {
  q: { en: string; ar: string };
  ask: string;
  assistant: { en: string; ar: string };
  site: { en: string; ar: string };
  here: { en: string; ar: string };
}

const ROWS: Row[] = [
  {
    q: { en: 'Is City Hall open tomorrow, Thursday Dec 17?', ar: 'هل مبنى البلدية مفتوح غدًا، الخميس 17 ديسمبر؟' },
    ask: 'Is City Hall open tomorrow?',
    assistant: {
      en: '“Yes. City Hall is normally open on Thursdays from 8:30 a.m. to 5 p.m. The indexed City website content does not show a closure for Thursday, December 17.” (7:02 PM)',
      ar: '«نعم. مبنى البلدية مفتوح عادةً أيام الخميس من 8:30 صباحًا حتى 5 مساءً، ولا يظهر في محتوى الموقع المفهرس إغلاق يوم الخميس 17 ديسمبر.» (7:02 مساءً)',
    },
    site: {
      en: 'A pop-up on the same page: “City buildings will be closed on Thursday, Dec. 17 for a staff in-service day.” It loads from an API, not from the page HTML.',
      ar: 'نافذة منبثقة على الصفحة نفسها: «ستُغلق مباني البلدية يوم الخميس 17 ديسمبر ليوم تدريب للموظفين». تُحمَّل من واجهة برمجية وليس من نص الصفحة.',
    },
    here: {
      en: 'Reads that API every 15 minutes and checks the notices for the date asked about before saying a building is open.',
      ar: 'يقرأ تلك الواجهة كل 15 دقيقة، ويتحقق من إشعارات التاريخ المطلوب قبل أن يقول إن مبنى ما مفتوح.',
    },
  },
  {
    q: { en: 'What day is trash pickup at 40555 Utica Road, and does Christmas change it?', ar: 'ما هو يوم جمع القمامة في 40555 Utica Road، وهل يغيره عيد الميلاد؟' },
    ask: 'What day is my trash picked up at 40555 Utica Road? Does Christmas change it?',
    assistant: {
      en: '“I could not verify the regular pickup day for 40555 Utica Road.” Then a 2024 example: Wednesday moves to Thursday, Thursday to Friday, Friday to Saturday.',
      ar: '«لم أتمكن من التحقق من يوم الجمع المعتاد لـ 40555 Utica Road»، ثم مثال من عام 2024: ينتقل الأربعاء إلى الخميس، والخميس إلى الجمعة، والجمعة إلى السبت.',
    },
    site: {
      en: 'The pickup day per address is in the city’s Trash Collection map, and the 2026/27 delay list says “Christmas Day, Friday, Dec. 25, 2026, one day delay Friday only”.',
      ar: 'يوم الجمع لكل عنوان موجود في خريطة جمع القمامة لدى البلدية، وقائمة تأخيرات 2026/27 تقول: «عيد الميلاد، الجمعة 25 ديسمبر 2026، تأخير يوم واحد لأيام الجمعة فقط».',
    },
    here: {
      en: 'Finds the parcel, reads its collection district from the city’s map, and applies this year’s delay list, where only Friday routes move, to Saturday, Dec 26. If the map is down, it says so instead of guessing.',
      ar: 'يجد العقار، ويقرأ منطقة الجمع من خريطة البلدية، ويطبق قائمة تأخيرات هذا العام، حيث ينتقل جمع يوم الجمعة وحده إلى السبت 26 ديسمبر. وإذا كانت الخريطة متوقفة يقول ذلك بدل التخمين.',
    },
  },
  {
    q: { en: 'Do I need a permit for a deck, and how close to the property line can it be?', ar: 'هل أحتاج إلى تصريح لسطح خشبي، وكم يمكن أن يقترب من حدود العقار؟' },
    ask: 'How close to my back property line can I build a deck at 40555 Utica Road?',
    assistant: {
      en: '“I could not verify from the indexed City website content whether a building permit is required for your deck.” The distance “depends on your zoning district and lot.”',
      ar: '«لم أتمكن من التحقق من محتوى الموقع المفهرس مما إذا كان السطح الخشبي يحتاج إلى تصريح بناء»، وأن المسافة «تعتمد على تصنيف منطقتك وقطعة الأرض».',
    },
    site: {
      en: 'The Permit Applications page links a Deck Permit Packet, and the parcel layer has every parcel’s zoning district.',
      ar: 'صفحة طلبات التصاريح تحتوي على ملف تصريح السطح الخشبي، وطبقة العقارات تحتوي على تصنيف كل عقار.',
    },
    here: {
      en: 'Looks up the parcel’s district, applies that district’s rear yard and Section 28.10, and links the permit packet.',
      ar: 'يبحث عن تصنيف العقار، ويطبق عمق الفناء الخلفي لذلك التصنيف والمادة 28.10، ويضع رابط ملف التصريح.',
    },
  },
];

export function WhyPanel({ lang, onTry }: { lang: Lang; onTry: (q: string) => void }) {
  return (
    <section className="why">
      <h2>{s('whyTitle', lang)}</h2>
      <p>
        {lang === 'ar'
          ? 'في 16 ديسمبر 2026 طرحتُ على المساعد الذكي في موقع بلدية ستيرلنغ هايتس ثلاثة أسئلة قد يطرحها أي ساكن. كانت الإجابات موجودة في موقع البلدية وخرائطها، لكن المساعد يبحث في نصوص الصفحات المفهرسة فقط، ولا يعرف التاريخ الذي يسأل عنه الساكن ولا عقاره.'
          : 'On 16 December 2026 I asked the City of Sterling Heights website assistant three questions a resident might ask. The answers were on the city’s own site and maps, but the assistant searches indexed page text, so it cannot see a notice that loads from an API, and it has no way to look up the date or the parcel a question is about.'}
      </p>
      <div className="rows">
        {ROWS.map((r) => (
          <div className="row" key={r.ask}>
            <p className="rq" dir="auto">
              {r.q[lang]}
            </p>
            <dl>
              <dt>{lang === 'ar' ? 'المساعد الحالي قال' : 'The city’s assistant said'}</dt>
              <dd dir="auto">{r.assistant[lang]}</dd>
              <dt>{lang === 'ar' ? 'موقع البلدية يقول' : 'The city’s site says'}</dt>
              <dd dir="auto">{r.site[lang]}</dd>
              <dt>{lang === 'ar' ? 'هذا النموذج' : 'This demo'}</dt>
              <dd dir="auto">{r.here[lang]}</dd>
            </dl>
            <button type="button" className="chip" onClick={() => onTry(r.ask)}>
              {lang === 'ar' ? 'جرّبه كما كان يوم 16 ديسمبر' : 'Try it as of 16 Dec'}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
