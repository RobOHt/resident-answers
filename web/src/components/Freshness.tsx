import { useEffect, useState } from 'react';
import { formatCheckedAt } from '../../../src/core/time';
import type { DataProvider } from '../../../src/core/tools';
import type { Lang } from '../../../src/core/types';
import { loadData, type Replay } from '../provider';
import { s } from '../strings';

interface Row {
  label: string;
  when: string | null;
  ok: boolean;
  note?: string;
}

export function Freshness({ dp, lang, replay }: { dp: DataProvider; lang: Lang; replay?: Replay }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const [notices, refuse, districts, status] = await Promise.all([
        dp.notices(),
        dp.refuse(),
        dp.trashDistricts(),
        loadData('status').catch(() => null) as Promise<{ sources?: Record<string, { ok: boolean; error?: string; lastAttempt?: string }> } | null>,
      ]);
      const tz = dp.city.timeZone;
      const fmt = (iso?: string | null) => (iso ? formatCheckedAt(iso, tz, lang) : null);
      const trashStatus = status?.sources?.trash;
      const out: Row[] = [
        {
          label: s('notices', lang),
          when: fmt(notices?.checkedAt),
          ok: Boolean(notices) && (notices?.feeds ?? []).every((f) => f.ok),
          note: notices ? `${notices.notices.length} ${lang === 'ar' ? 'إشعار' : notices.notices.length === 1 ? 'notice' : 'notices'}` : undefined,
        },
        { label: s('delays', lang), when: fmt(refuse?.checkedAt), ok: Boolean(refuse?.ok) },
        {
          label: s('districts', lang),
          when: districts ? fmt(districts.snapshotAt) : null,
          ok: Boolean(districts),
          note: !districts && trashStatus && !trashStatus.ok ? (lang === 'ar' ? 'خادم الخرائط لدى البلدية لا يستجيب' : "the city's map server is not answering") : undefined,
        },
        { label: s('parcels', lang), when: s('live', lang), ok: true },
      ];
      if (alive) setRows(out);
    })();
    return () => {
      alive = false;
    };
  }, [dp, lang, replay]);

  if (!rows) return null;
  return (
    <section className="fresh" aria-label={s('freshness', lang)}>
      <h2>{s('freshness', lang)}</h2>
      <ul>
        {rows.map((r) => (
          <li key={r.label} className={r.ok ? 'ok' : 'bad'}>
            <span className="dot" aria-hidden="true" />
            <span className="lbl">{r.label}</span>
            <span className="val">
              {r.when ? (r.when === s('live', lang) ? r.when : `${s('checked', lang)} ${r.when}`) : s('unavailable', lang)}
              {r.note ? ` · ${r.note}` : ''}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
