import { useState } from 'react';
import type { Answer, AnswerSection } from '../../../src/answer/compose';
import { formatCheckedAt } from '../../../src/core/time';
import type { Lang, Source } from '../../../src/core/types';
import { s } from '../strings';

/** Renders **bold** spans; everything else is plain text, so nothing from a data file is ever treated as HTML. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>))}
    </>
  );
}

function SourceItem({ src, lang, timeZone }: { src: Source; lang: Lang; timeZone: string }) {
  const when = src.checkedAt ? `${src.kind === 'gis' && /saved copy/i.test(src.title) ? s('copied', lang) : s('checked', lang)} ${formatCheckedAt(src.checkedAt, timeZone, lang)}` : null;
  return (
    <li>
      <a href={src.url} target="_blank" rel="noreferrer" dir="auto">
        {src.title}
      </a>
      {when && <span className="when"> · {when}</span>}
    </li>
  );
}

type Block = { kind: 'text'; text: string } | { kind: 'group'; title: string; items: string[] };

/** A line ending in ":" followed by bullet lines becomes a group that starts folded, so long rules stay out of the way. */
function blocks(details: string[]): Block[] {
  const out: Block[] = [];
  for (let i = 0; i < details.length; i++) {
    const d = details[i];
    if (d.trimEnd().endsWith(':') && details[i + 1]?.startsWith('•')) {
      const items: string[] = [];
      while (details[i + 1]?.startsWith('•')) items.push(details[++i].replace(/^•\s*/, ''));
      out.push({ kind: 'group', title: d.trimEnd().replace(/:$/, ''), items });
    } else out.push({ kind: 'text', text: d.replace(/^•\s*/, '') });
  }
  return out;
}

function Section({ sec, lang, timeZone }: { sec: AnswerSection; lang: Lang; timeZone: string }) {
  return (
    <article className={`card tone-${sec.tone}`}>
      <p className="headline" dir="auto">
        <Rich text={sec.headline} />
      </p>
      {blocks(sec.details).map((b, i) =>
        b.kind === 'text' ? (
          <p key={i} className="detail" dir="auto">
            <Rich text={b.text} />
          </p>
        ) : (
          <details key={i} className="group">
            <summary dir="auto">
              {b.title} <span className="count">({b.items.length})</span>
            </summary>
            <ul>
              {b.items.map((t, j) => (
                <li key={j} dir="auto">
                  <Rich text={t} />
                </li>
              ))}
            </ul>
          </details>
        ),
      )}
      {sec.quotes.map((q, i) => (
        <blockquote key={i} lang="en" dir="ltr">
          <span className="qsrc">
            {s('noticeFrom', lang)} ({q.source}):
          </span>{' '}
          “{q.text}”
        </blockquote>
      ))}
      {sec.links.length > 0 && (
        <div className="docs">
          <span>{s('documents', lang)}:</span>
          {sec.links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
              {l.title}
            </a>
          ))}
        </div>
      )}
      {sec.warnings.length > 0 && (
        <ul className="warnings">
          {sec.warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}
      {sec.sources.length > 0 && (
        <details className="sources" open>
          <summary>{s('sources', lang)}</summary>
          <ul>
            {sec.sources.map((src, i) => (
              <SourceItem key={i} src={src} lang={lang} timeZone={timeZone} />
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

function Trace({ answer, lang }: { answer: Answer; lang: Lang }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!answer.trace.length) return null;
  const total = answer.trace.reduce((a, t) => a + t.ms, 0);
  return (
    <details className="trace">
      <summary>
        {s('trace', lang)} · {answer.trace.length} {answer.trace.length === 1 ? s('toolCall', lang) : s('toolCalls', lang)} · {total} ms
      </summary>
      <ol>
        {answer.trace.map((t, i) => (
          <li key={i} dir="ltr">
            <code>{t.tool}</code> <span className="ro">{s('readOnly', lang)}</span>
            <span className="tin">{JSON.stringify(t.input)}</span>
            <span className={t.ok ? 'tok' : 'tfail'}>{t.summary}</span>
            <span className="tms">{t.ms} ms</span>
            <button type="button" className="link" onClick={() => setOpen(open === i ? null : i)}>
              {open === i ? s('hideData', lang) : s('showData', lang)}
            </button>
            {open === i && <pre>{JSON.stringify(t.output, null, 2)}</pre>}
          </li>
        ))}
      </ol>
    </details>
  );
}

export function AnswerView({ answer, timeZone }: { answer: Answer; timeZone: string }) {
  const lang = answer.lang;
  return (
    <section className="answer" lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <p className="q" dir="auto">
        {answer.question}
      </p>
      {answer.sections.map((sec, i) => (
        <Section key={i} sec={sec} lang={lang} timeZone={timeZone} />
      ))}
      <Trace answer={answer} lang={lang} />
    </section>
  );
}
