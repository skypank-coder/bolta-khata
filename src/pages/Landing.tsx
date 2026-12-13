import { HeroDemo } from '../components/HeroDemo';
import { BrowserNotice } from '../components/BrowserNotice';
import { LangSwitch } from '../components/LangSwitch';
import { TrialButton } from '../components/TrialButton';
import { SakhiButton, Tour } from '../components/Tour';
import { SITE_TOUR, markTourSeen, tourSeen } from '../lib/tours';
import { useEffect, useState } from 'react';
import type { User } from '../lib/api';
import { useDeviceLang } from '../lib/prefs';
import { SITE } from '../lib/site';
import { UI } from '../lib/ui';

const BREAK_IT: Record<'hi' | 'mr' | 'en', string> = {
  hi: 'इसे तोड़कर देखिए: हर फ़ैसले की वजह',
  mr: 'हे तोडून पाहा: प्रत्येक निर्णयाचं कारण',
  en: 'Try to break it: see why it decides',
};

/** The public website: what it is, how a meeting works, who it is for, and a way in. */
export function Landing({ user, go, onTrial }: { user: User | null; go: (to: string) => void; onTrial: () => Promise<void> }) {
  const [lang] = useDeviceLang();
  const s = SITE[lang];
  const [touring, setTouring] = useState(false);
  // Sakhi greets first-time visitors and walks them through the page.
  useEffect(() => {
    if (tourSeen('site')) return;
    const t = setTimeout(() => setTouring(true), 1400);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="min-h-screen">
      <header className="cloth sticky top-0 z-30 border-b-4 border-haldi/70">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4">
          <img src="/icon.svg" alt="" className="h-10 w-10 shrink-0 rounded-lg ring-2 ring-patra/30" />
          <p className="min-w-0 flex-1 truncate font-display text-2xl text-patra"><span className="hidden min-[400px]:inline">{s.hero.title}</span></p>
          <LangSwitch />
          {user ? (
            <button type="button" onClick={() => go('/groups')} className="min-h-[44px] shrink-0 whitespace-nowrap rounded-lg bg-patra px-3 font-display text-lg text-bahi sm:px-4">{s.nav.dashboard}</button>
          ) : (
            <>
              <button type="button" onClick={() => go('/login')} className="hidden min-h-[44px] rounded-lg px-4 font-display text-lg text-patra ring-1 ring-patra/40 sm:block">{s.nav.login}</button>
              <button type="button" onClick={() => go('/signup')} className="min-h-[44px] shrink-0 whitespace-nowrap rounded-lg bg-patra px-3 font-display text-lg text-bahi sm:px-4">{s.nav.signup}</button>
            </>
          )}
        </div>
      </header>
      <BrowserNotice lang={lang} where="site" />

      {/* Hero: the promise on the left, a meeting playing on the right */}
      <section className="cloth relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 lg:grid-cols-2 lg:py-20">
          <div className="text-patra">
            <h1 className="font-display text-6xl leading-none sm:text-7xl">{s.hero.title}</h1>
            <p className="mt-2 text-lg font-semibold text-patra/85">{s.hero.meaning}</p>
            <p className="mt-4 font-display text-3xl leading-tight text-haldi-light sm:text-4xl">{s.hero.line}</p>
            <p className="mt-5 max-w-xl text-xl leading-relaxed text-patra/90">{s.hero.sub}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-start">
              {user ? (
                <button
                  type="button"
                  onClick={() => go('/groups')}
                  className="min-h-[60px] whitespace-nowrap rounded-xl bg-haldi px-6 font-display text-2xl text-bahi-dark shadow-[0_5px_0_#8a6200] active:translate-y-1"
                >
                  {s.hero.open}
                </button>
              ) : (
                <div data-tour="trial"><TrialButton
                  onTrial={onTrial}
                  label={`▶ ${s.hero.trial}`}
                  className="min-h-[60px] whitespace-nowrap rounded-xl bg-haldi px-6 font-display text-2xl text-bahi-dark shadow-[0_5px_0_#8a6200] active:translate-y-1"
                /></div>
              )}
              {!user && (
                <button
                  type="button"
                  data-tour="signup"
                  onClick={() => go('/signup')}
                  className="min-h-[60px] whitespace-nowrap rounded-xl bg-patra px-6 font-display text-2xl text-bahi shadow-[0_5px_0_#4a0a0c] active:translate-y-1"
                >
                  {s.hero.primary}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => go('/parkho')}
              className="mt-4 min-h-[44px] rounded-lg px-4 text-lg font-semibold text-haldi-light ring-1 ring-haldi/60 hover:bg-bahi-dark/40"
            >
              🔍 {BREAK_IT[lang]}
            </button>
            {!user && <p className="mt-3 max-w-xl text-patra/85">{s.hero.trialHint}</p>}
            <button type="button" onClick={() => go('/demo')} className="mt-1 min-h-[44px] px-1 text-left text-patra/85 underline underline-offset-4 hover:text-patra">
              {s.hero.offlineDemo}
            </button>
          </div>
          <div data-tour="hero-demo"><HeroDemo lang={lang} heardLabel={UI[lang].heard} stamp={UI[lang].stampOk} /></div>
        </div>
        <dl className="border-t border-patra/20 bg-bahi-dark/40">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-6 sm:grid-cols-4">
            {s.stats.map(([big, small]) => (
              <div key={small}>
                <dt className="font-display text-4xl text-haldi-light num">{big}</dt>
                <dd className="text-patra/85">{small}</dd>
              </div>
            ))}
          </div>
        </dl>
      </section>

      {/* How a meeting works: a real sequence, so it is numbered */}
      <section className="bg-patra" data-tour="how">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="font-display text-4xl text-bahi">{s.howTitle}</h2>
          <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {s.how.map(([icon, title, text], i) => (
              <li key={title} className="relative rounded-2xl bg-patra-deep/50 p-5 ring-1 ring-bahi/15">
                <span className="absolute -top-4 left-5 grid h-9 w-9 place-items-center rounded-full bg-bahi font-display text-lg text-patra num">{i + 1}</span>
                <span aria-hidden className="text-4xl">{icon}</span>
                <p className="mt-2 font-display text-2xl text-bahi">{title}</p>
                <p className="mt-1 text-lg leading-snug text-neel">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="ledger-paper bound">
        <div className="mx-auto max-w-6xl py-16 pl-20 pr-4">
          <h2 className="font-display text-4xl text-bahi">{s.featuresTitle}</h2>
          <ul className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {s.features.map(([icon, title, text]) => (
              <li key={title} className="flex gap-4">
                <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-patra text-3xl shadow-[0_0_0_3px_#E0A100]">{icon}</span>
                <div>
                  <p className="font-display text-xl leading-tight text-bahi">{title}</p>
                  <p className="mt-1 text-lg leading-snug text-neel">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="cloth">
        <div className="mx-auto max-w-6xl px-4 py-16 text-patra">
          <h2 className="font-display text-4xl">{s.forTitle}</h2>
          <ul className="mt-8 grid gap-5 lg:grid-cols-3">
            {s.for.map(([who, price, text], i) => (
              <li key={who} className={`rounded-2xl p-6 ${i === 0 ? 'bg-patra text-neel shadow-[0_0_0_4px_#E0A100]' : 'bg-bahi-dark/50 ring-1 ring-patra/20'}`}>
                <p className={`font-display text-2xl ${i === 0 ? 'text-bahi' : ''}`}>{who}</p>
                <p className={`mt-1 font-display text-3xl ${i === 0 ? 'text-mohar' : 'text-haldi-light'}`}>{price}</p>
                <p className="mt-3 text-lg leading-snug">{text}</p>
              </li>
            ))}
          </ul>
          <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <h2 className="font-display text-3xl">{s.trustTitle}</h2>
              <ul className="mt-3 space-y-2 text-lg text-patra/90">
                {s.trust.map((x) => <li key={x} className="flex gap-2"><span aria-hidden className="text-haldi-light">🔒</span>{x}</li>)}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => go(user ? '/groups' : '/signup')}
              className="min-h-[60px] rounded-xl bg-haldi px-8 font-display text-2xl text-bahi-dark shadow-[0_5px_0_#8a6200] active:translate-y-1"
            >
              {s.cta}
            </button>
          </div>
        </div>
      </section>

      {touring ? (
        <Tour steps={SITE_TOUR} lang={lang} onDone={() => { markTourSeen('site'); setTouring(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
      ) : (
        <SakhiButton onClick={() => setTouring(true)} label={lang === 'en' ? 'Ask Sakhi' : lang === 'mr' ? 'सखीला विचारा' : 'सखी से पूछिए'} />
      )}

      <footer className="bg-bahi-dark py-6 text-center text-sm text-patra/75">
        <p>{s.footer} <a className="inline-block px-2 py-3 underline" href="https://github.com/skypank-coder/bolta-khata" target="_blank" rel="noreferrer">GitHub</a></p>
      </footer>
    </div>
  );
}
