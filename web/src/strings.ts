import type { Lang } from '../../src/core/types';

const STRINGS = {
  title: { en: 'Resident Answers', ar: 'إجابات للسكان' },
  place: { en: 'Sterling Heights, Michigan', ar: 'ستيرلنغ هايتس، ميشيغان' },
  lede: {
    en: "Answers that check today's city notices and the resident's own parcel before replying, with the source of every fact.",
    ar: 'إجابات تتحقق من إشعارات البلدية لهذا اليوم ومن بيانات عقار الساكن قبل الرد، مع مصدر كل معلومة.',
  },
  disclaimer: {
    en: 'Independent demo. Not affiliated with the City of Sterling Heights or GovAI. Check anything important with the city.',
    ar: 'نموذج مستقل، غير تابع لبلدية ستيرلنغ هايتس ولا لشركة GovAI. تحقق من أي أمر مهم مع البلدية.',
  },
  askLabel: { en: 'Ask a question', ar: 'اطرح سؤالًا' },
  askPlaceholder: { en: 'Is City Hall open tomorrow?', ar: 'هل مبنى البلدية مفتوح غدًا؟' },
  addressLabel: { en: 'Your address (optional)', ar: 'عنوانك (اختياري)' },
  addressPlaceholder: { en: '40555 Utica Road', ar: '40555 Utica Road' },
  ask: { en: 'Ask', ar: 'اسأل' },
  asking: { en: 'Checking…', ar: 'جارٍ التحقق…' },
  examples: { en: 'Try one', ar: 'جرّب سؤالًا' },
  replayOn: { en: 'Replaying', ar: 'إعادة تشغيل' },
  replayNote: {
    en: 'The city notices are the copy saved at that moment. Maps, parcels and the holiday delay list are read today.',
    ar: 'إشعارات البلدية هي النسخة المحفوظة في تلك اللحظة، أما الخرائط والعقارات وقائمة تأخيرات العطل فتُقرأ اليوم.',
  },
  replayExit: { en: 'Back to today', ar: 'العودة إلى اليوم' },
  replayButton: { en: 'Replay 16 Dec at 7:07 PM', ar: 'إعادة 16 ديسمبر الساعة 7:07 مساءً' },
  sources: { en: 'Sources', ar: 'المصادر' },
  checked: { en: 'checked', ar: 'آخر تحقق' },
  copied: { en: 'copied', ar: 'نُسخت' },
  documents: { en: 'Documents', ar: 'المستندات' },
  trace: { en: 'How this was answered', ar: 'كيف تمت الإجابة' },
  toolCall: { en: 'tool call', ar: 'استدعاء أداة' },
  toolCalls: { en: 'tool calls', ar: 'استدعاءات أدوات' },
  readOnly: { en: 'read only', ar: 'قراءة فقط' },
  showData: { en: 'Show data', ar: 'عرض البيانات' },
  hideData: { en: 'Hide data', ar: 'إخفاء البيانات' },
  noticeFrom: { en: 'The city posted', ar: 'نشرت البلدية' },
  freshness: { en: 'Data', ar: 'البيانات' },
  notices: { en: 'City notices', ar: 'إشعارات البلدية' },
  delays: { en: 'Holiday delays', ar: 'تأخيرات العطل' },
  districts: { en: 'Collection districts', ar: 'مناطق الجمع' },
  parcels: { en: 'Parcels and zoning', ar: 'العقارات والتصنيف' },
  live: { en: 'live', ar: 'مباشر' },
  unavailable: { en: 'unavailable', ar: 'غير متاح' },
  language: { en: 'العربية', ar: 'English' },
  whyTitle: { en: 'Why this exists', ar: 'لماذا هذا النموذج' },
  mcpTitle: { en: 'The same tools, for an assistant', ar: 'الأدوات نفسها، لأي مساعد ذكي' },
  footer: {
    en: 'Data from the City of Sterling Heights website and its public map layers. Built by Robin Zhong.',
    ar: 'البيانات من موقع بلدية ستيرلنغ هايتس وطبقات الخرائط العامة لديها. من إعداد Robin Zhong.',
  },
} satisfies Record<string, Record<Lang, string>>;

export type StringKey = keyof typeof STRINGS;

export function s(key: StringKey, lang: Lang): string {
  return STRINGS[key][lang];
}
