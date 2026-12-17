/**
 * Reads the city's live notices: the homepage pop-up (CivicPlus splash modal API), the Alert Center feed,
 * and recent News Flash posts that announce closures or delays.
 */
import { XMLParser } from 'fast-xml-parser';
import type { CityConfig } from '../city/sterling-heights';
import { extractNotice, htmlToText, noticeFromSplash } from '../core/notices';
import { diffDays, ymdInZone } from '../core/time';
import type { FeedStatus, Notice, NoticesFile } from '../core/types';
import { httpGet, httpJson } from './http';

const CLOSURE_WORDS = /\b(closed|closure|closures|close early|holiday hours|delay|delayed|cancel(?:led|ed)?|in-service|reopen)\b/i;

interface RssItem {
  title?: string;
  description?: string;
  link?: string;
  pubDate?: string;
  guid?: string | { '#text'?: string };
}

export async function readRss(url: string): Promise<RssItem[]> {
  const { status, text } = await httpGet(url);
  if (status !== 200) throw new Error(`HTTP ${status}`);
  const xml = new XMLParser({ ignoreAttributes: true, processEntities: true }).parse(text);
  const items = xml?.rss?.channel?.item;
  if (!items) return [];
  return Array.isArray(items) ? items : [items];
}

function rssDate(pubDate: string | undefined, timeZone: string): string | undefined {
  if (!pubDate) return undefined;
  const t = Date.parse(pubDate);
  return Number.isNaN(t) ? undefined : ymdInZone(new Date(t), timeZone);
}

function rssNotice(item: RssItem, source: 'alert' | 'news', ref: string, url: string): Notice {
  const title = htmlToText(String(item.title ?? '')).trim();
  const text = htmlToText(String(item.description ?? '')).trim() || title;
  const { dates, effects } = extractNotice(title, `${title}. ${text}`, ref);
  return {
    id: `${source}-${String(typeof item.guid === 'object' ? item.guid?.['#text'] : item.guid ?? item.link ?? title).replace(/\W+/g, '-').slice(-60)}`,
    source,
    title,
    text,
    url: String(item.link ?? url),
    published: ref,
    dates,
    effects,
  };
}

export interface IcsEvent {
  summary: string;
  date: string;
  url: string | null;
}

/** Minimal iCalendar reader: unfolds lines and returns each event's summary, start date and event URL. */
export function parseIcs(text: string): IcsEvent[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const out: IcsEvent[] = [];
  for (const block of unfolded.split('BEGIN:VEVENT').slice(1)) {
    const field = (name: string) => block.match(new RegExp(`^${name}[^:\\r\\n]*:(.*)$`, 'm'))?.[1]?.trim() ?? '';
    const start = field('DTSTART').match(/(\d{4})(\d{2})(\d{2})/);
    if (!start) continue;
    const url = (field('DESCRIPTION').match(/https?:\/\/\S+/) ?? field('URL').match(/https?:\/\/\S+/))?.[0] ?? null;
    out.push({ summary: field('SUMMARY').replace(/\\,/g, ',').replace(/\\;/g, ';'), date: `${start[1]}-${start[2]}-${start[3]}`, url });
  }
  return out;
}

/** The closure text of a CivicPlus calendar event page sits in its description block. */
export function eventDescription(html: string): string {
  const m = html.match(/<div itemprop="description"[^>]*>([\s\S]*?)<\/div>/i);
  return m ? htmlToText(m[1]) : '';
}

interface EventCache {
  [url: string]: { fetchedAt: string; text: string };
}

/**
 * Upcoming "City Buildings Closed" events from the city calendar. Event pages are re-read at most twice a day,
 * except in the three days before the event, so the refresh stays light on the city's site.
 */
async function calendarClosures(city: CityConfig, now: Date, today: string, cache: EventCache): Promise<{ notices: Notice[]; items: number }> {
  const { status, text } = await httpGet(city.endpoints.calendarIcal);
  if (status !== 200) throw new Error(`HTTP ${status}`);
  const events = parseIcs(text).filter((e) => /\bclos(?:ed|ure|ing)\b/i.test(e.summary) && diffDays(today, e.date) >= -1 && diffDays(today, e.date) <= 400);
  const notices: Notice[] = [];
  const seen = new Set<string>();
  for (const ev of events) {
    let body = '';
    if (ev.url) {
      const cached = cache[ev.url];
      const age = cached ? (now.getTime() - Date.parse(cached.fetchedAt)) / 3_600_000 : Infinity;
      if (cached && age < 12 && diffDays(today, ev.date) > 3) body = cached.text;
      else {
        try {
          const page = await httpGet(ev.url);
          if (page.status === 200) {
            body = eventDescription(page.text);
            cache[ev.url] = { fetchedAt: now.toISOString(), text: body };
          }
        } catch {
          body = cached?.text ?? '';
        }
      }
    }
    const ref = ev.date;
    const extracted = body ? extractNotice(ev.summary, body, ref) : { dates: [], effects: [] };
    // An event with no description, or one whose text names no date, still closes city buildings on its date.
    const effects = extracted.effects.length
      ? extracted.effects
      : extractNotice(ev.summary, `City buildings will be closed on ${ev.date}.`, ref).effects.map((e) => ({ ...e, sentence: `${ev.summary} (city calendar, ${ev.date})` }));
    // The city posts one event per day of a two day closure, both with the same text.
    const key = `${body}|${extracted.dates.join(',')}`;
    if (body && seen.has(key)) continue;
    seen.add(key);
    notices.push({
      id: `calendar-${(ev.url ?? ev.date).replace(/\D+/g, '')}`,
      source: 'calendar',
      title: ev.summary,
      text: body || `${ev.summary} on ${ev.date}.`,
      url: ev.url ?? `${city.website}/Calendar.aspx`,
      published: ev.date,
      dates: [...new Set([ev.date, ...extracted.dates])].sort(),
      effects,
    });
  }
  return { notices, items: notices.length };
}

export async function fetchNotices(city: CityConfig, now = new Date(), cache: EventCache = {}): Promise<NoticesFile> {
  const checkedAt = now.toISOString();
  const today = ymdInZone(now, city.timeZone);
  const feeds: FeedStatus[] = [];
  const notices: Notice[] = [];

  try {
    const json = await httpJson<Record<string, unknown>>(city.endpoints.splashModal);
    const n = noticeFromSplash(json as never, `${city.website}/`, today);
    if (n) notices.push(n);
    feeds.push({ name: 'Homepage pop-up notice', url: city.endpoints.splashModal, ok: true, checkedAt, items: n ? 1 : 0 });
  } catch (e) {
    feeds.push({ name: 'Homepage pop-up notice', url: city.endpoints.splashModal, ok: false, checkedAt, error: (e as Error).message });
  }

  try {
    const items = await readRss(city.endpoints.alertCenterRss);
    for (const it of items) notices.push(rssNotice(it, 'alert', rssDate(it.pubDate, city.timeZone) ?? today, `${city.website}/AlertCenter.aspx`));
    feeds.push({ name: 'Alert Center', url: city.endpoints.alertCenterRss, ok: true, checkedAt, items: items.length });
  } catch (e) {
    feeds.push({ name: 'Alert Center', url: city.endpoints.alertCenterRss, ok: false, checkedAt, error: (e as Error).message });
  }

  try {
    const items = await readRss(city.endpoints.newsFlashRss);
    let kept = 0;
    for (const it of items) {
      const published = rssDate(it.pubDate, city.timeZone) ?? today;
      if (diffDays(published, today) > 60) continue;
      const blob = `${it.title ?? ''} ${htmlToText(String(it.description ?? ''))}`;
      if (!CLOSURE_WORDS.test(blob)) continue;
      const n = rssNotice(it, 'news', published, `${city.website}/CivicAlerts.aspx`);
      if (!n.effects.length && !n.dates.length) continue;
      notices.push(n);
      kept++;
    }
    feeds.push({ name: 'News Flash', url: city.endpoints.newsFlashRss, ok: true, checkedAt, items: kept });
  } catch (e) {
    feeds.push({ name: 'News Flash', url: city.endpoints.newsFlashRss, ok: false, checkedAt, error: (e as Error).message });
  }

  try {
    const r = await calendarClosures(city, now, today, cache);
    notices.push(...r.notices);
    feeds.push({ name: 'City calendar closures', url: city.endpoints.calendarIcal, ok: true, checkedAt, items: r.items });
  } catch (e) {
    feeds.push({ name: 'City calendar closures', url: city.endpoints.calendarIcal, ok: false, checkedAt, error: (e as Error).message });
  }

  return { city: city.id, checkedAt, feeds, notices };
}
