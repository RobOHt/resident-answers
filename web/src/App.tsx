import { useEffect, useMemo, useRef, useState } from 'react';
import { answerQuestion, type Answer } from '../../src/answer/compose';
import type { Lang } from '../../src/core/types';
import { AnswerView } from './components/AnswerView';
import { Freshness } from './components/Freshness';
import { McpPanel } from './components/McpPanel';
import { WhyPanel } from './components/WhyPanel';
import { browserProvider, REPLAYS, replayFromUrl, type Replay } from './provider';
import { s } from './strings';

export const EXAMPLES: Record<Lang, string[]> = {
  en: [
    'Is City Hall open tomorrow?',
    'Is the Community Center open on Thursday?',
    'What day is my trash picked up at 40555 Utica Road? Does Christmas change it?',
    'How close to my back property line can I build a deck at 40555 Utica Road?',
    'Do I need a permit to build a deck?',
  ],
  ar: [
    'هل مبنى البلدية مفتوح غدًا؟',
    'هل المركز المجتمعي مفتوح يوم الخميس؟',
    'ما هو يوم جمع القمامة في 40555 Utica Road؟ هل يتغير في عيد الميلاد؟',
    'كم يجب أن يبعد السطح الخشبي عن حدود العقار الخلفية في 40555 Utica Road؟',
    'هل أحتاج إلى تصريح لبناء سطح خشبي؟',
  ],
};

function readQuery(): { q: string; address: string } {
  const p = new URLSearchParams(location.search);
  return { q: p.get('q') ?? '', address: p.get('address') ?? '' };
}

function writeQuery(q: string, address: string, replay?: Replay) {
  const p = new URLSearchParams(location.search);
  if (q) p.set('q', q);
  else p.delete('q');
  if (address) p.set('address', address);
  else p.delete('address');
  if (replay) p.set('replay', replay.id);
  else p.delete('replay');
  const qs = p.toString();
  history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}`);
}

export function App() {
  const initial = useMemo(readQuery, []);
  const [replay, setReplay] = useState<Replay | undefined>(replayFromUrl());
  const dp = useMemo(() => browserProvider(replay), [replay]);
  const [uiLang, setUiLang] = useState<Lang>(/[؀-ۿ]/.test(initial.q) ? 'ar' : 'en');
  const [question, setQuestion] = useState(initial.q);
  const [address, setAddress] = useState(initial.address);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bumping the nonce asks the current question after React has applied every state change, so the
  // answer always uses the clock and data that are on screen.
  const [askNonce, setAskNonce] = useState(initial.q ? 1 : 0);
  const askId = useRef(0);
  const addressRef = useRef<HTMLInputElement>(null);
  const fromLink = useRef(Boolean(initial.q));

  useEffect(() => {
    document.documentElement.lang = uiLang;
    document.documentElement.dir = uiLang === 'ar' ? 'rtl' : 'ltr';
  }, [uiLang]);

  useEffect(() => {
    if (!askNonce) return;
    const text = question.trim();
    if (!text) return;
    const id = ++askId.current;
    setBusy(true);
    setError(null);
    writeQuery(text, address, replay);
    answerQuestion(dp, text, { address })
      .then((res) => {
        if (id !== askId.current) return;
        setAnswer(res);
        setUiLang(res.lang);
        if (res.needsAddress) setTimeout(() => addressRef.current?.focus(), 0);
        // A shared link that already holds the question should show its answer, which on a phone sits
        // below the fold. Only then, and only once, so a desktop visitor keeps the banner in view.
        if (fromLink.current) {
          fromLink.current = false;
          setTimeout(() => {
            const el = document.querySelector('section.answer');
            if (el && el.getBoundingClientRect().top > window.innerHeight - 120) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 60);
        }
      })
      .catch((e) => {
        if (id === askId.current) setError((e as Error).message);
      })
      .finally(() => {
        if (id === askId.current) setBusy(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askNonce]);

  const askNow = (q?: string) => {
    if (q !== undefined) setQuestion(q);
    setAskNonce((n) => n + 1);
  };

  const lang = uiLang;
  const replayLabel = replay ? (lang === 'ar' ? replay.labelAr : replay.label) : null;

  return (
    <div className="page">
      <header className="top">
        <div className="brand">
          <div className="mark" aria-hidden="true">
            RA
          </div>
          <div>
            <h1>{s('title', lang)}</h1>
            <p className="place">{s('place', lang)}</p>
          </div>
        </div>
        <button className="lang" type="button" onClick={() => setUiLang(lang === 'en' ? 'ar' : 'en')} lang={lang === 'en' ? 'ar' : 'en'}>
          {s('language', lang)}
        </button>
      </header>

      <p className="lede">{s('lede', lang)}</p>
      <p className="disclaimer">{s('disclaimer', lang)}</p>

      {replay && (
        <div className="replay" role="status">
          <span>
            <strong>{s('replayOn', lang)}:</strong> {replayLabel}
            <span className="replay-note">{s('replayNote', lang)}</span>
          </span>
          <button
            type="button"
            className="link"
            onClick={() => {
              setReplay(undefined);
              if (question) askNow();
            }}
          >
            {s('replayExit', lang)}
          </button>
        </div>
      )}

      <form
        className="ask"
        onSubmit={(e) => {
          e.preventDefault();
          askNow();
        }}
      >
        <label htmlFor="q">{s('askLabel', lang)}</label>
        <div className="askrow">
          <input
            id="q"
            name="q"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={s('askPlaceholder', lang)}
            autoComplete="off"
            dir="auto"
          />
          <button type="submit" disabled={busy || !question.trim()}>
            {busy ? s('asking', lang) : s('ask', lang)}
          </button>
        </div>
        <label htmlFor="address" className="small">
          {s('addressLabel', lang)}
        </label>
        <input
          id="address"
          name="address"
          ref={addressRef}
          className={answer?.needsAddress ? 'needs' : ''}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="40555 Utica Road"
          autoComplete="street-address"
          dir="ltr"
        />
      </form>

      <div className="examples" aria-label={s('examples', lang)}>
        <span>{s('examples', lang)}:</span>
        {EXAMPLES[lang].map((ex) => (
          <button key={ex} type="button" className="chip" dir="auto" onClick={() => askNow(ex)}>
            {ex}
          </button>
        ))}
        {!replay && (
          <button
            type="button"
            className="chip replaychip"
            onClick={() => {
              setReplay(REPLAYS[0]);
              askNow(question.trim() ? question : EXAMPLES[lang][0]);
            }}
          >
            {s('replayButton', lang)}
          </button>
        )}
      </div>

      <main aria-live="polite">
        {error && <div className="card error">{error}</div>}
        {answer && <AnswerView answer={answer} timeZone={dp.city.timeZone} />}
      </main>

      <Freshness dp={dp} lang={lang} replay={replay} />
      <WhyPanel
        lang={lang}
        onTry={(q) => {
          setReplay(REPLAYS[0]);
          askNow(q);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
      <McpPanel lang={lang} />

      <footer className="foot">
        <p>{s('footer', lang)}</p>
        <p>
          <a href="https://github.com/RobOHt/resident-answers">github.com/RobOHt/resident-answers</a>
        </p>
      </footer>
    </div>
  );
}
