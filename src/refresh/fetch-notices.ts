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

export async function fetchNotices(city: CityConfig, now = new Date()): Promise<NoticesFile> {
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

  return { city: city.id, checkedAt, feeds, notices };
}
