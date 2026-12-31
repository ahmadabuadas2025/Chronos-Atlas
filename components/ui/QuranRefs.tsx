'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import type { Locale } from '@/i18n/routing';
import { localizeDigits } from '@/lib/i18n/text';

/** The verses come from here at view time; the atlas stores references only, never the text. */
export const QURAN_API = 'https://api.alquran.cloud/v1';
/** Tanzil's Uthmani text and the Saheeh International translation (credited below). */
const EDITIONS = 'quran-uthmani,en.sahih';
/** Longer passages show their start here and continue on quran.com. */
const MAX_AYAHS = 10;

/** "19:56-57" → https://quran.com/19/56-57 */
export const quranUrl = (ref: string) => `https://quran.com/${ref.replace(':', '/')}`;

interface Ayah {
  n: number;
  ar: string;
  en: string;
}

/** "33:9-27" → { surah: 33, from: 9, to: 27 } */
export function parseRef(ref: string) {
  const [s, r = ''] = ref.split(':');
  const [a, b] = r.split('-').map(Number);
  return { surah: Number(s), from: a!, to: b ?? a! };
}

async function fetchAyahs(ref: string): Promise<{ ayahs: Ayah[]; more: boolean }> {
  const { surah, from, to } = parseRef(ref);
  const limit = Math.min(to - from + 1, MAX_AYAHS);
  const res = await fetch(
    `${QURAN_API}/surah/${surah}/editions/${EDITIONS}?offset=${from - 1}&limit=${limit}`,
  );
  if (!res.ok) throw new Error(String(res.status));
  const body = (await res.json()) as {
    data: { ayahs: { numberInSurah: number; text: string }[] }[];
  };
  const [ar, en] = body.data;
  if (!ar || !en) throw new Error('editions');
  return {
    ayahs: ar.ayahs.map((a, i) => ({
      n: a.numberInSurah,
      ar: a.text,
      en: en.ayahs[i]?.text ?? '',
    })),
    more: to - from + 1 > limit,
  };
}

/**
 * Qur'an references: each a link to quran.com and a button that fetches the verses from
 * api.alquran.cloud (Arabic; English translation in the English UI) with their credit.
 * Nothing is stored: the text lives in this component's state only.
 */
export function QuranRefs({ refs, locale }: { refs: readonly string[]; locale: Locale }) {
  const t = useTranslations('quran');
  if (!refs.length) return null;
  return (
    <div className="t-caption mt-1 text-(--fg-muted)" data-testid="quran-refs">
      {t('refs')}:{' '}
      {refs.map((r, k) => (
        <span key={r}>
          {k ? ', ' : null}
          <a
            href={quranUrl(r)}
            target="_blank"
            rel="noreferrer"
            className="text-(--accent) underline underline-offset-2"
            dir="ltr"
          >
            <bdi>{localizeDigits(r, locale)}</bdi>
          </a>
        </span>
      ))}
      <ul className="mt-1 space-y-1">
        {refs.map((r) => (
          <QuranRef key={r} refText={r} locale={locale} />
        ))}
      </ul>
    </div>
  );
}

function QuranRef({ refText, locale }: { refText: string; locale: Locale }) {
  const t = useTranslations('quran');
  const panel = useId();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<
    | { kind: 'idle' }
    | { kind: 'loading' }
    | { kind: 'error' }
    | { kind: 'ok'; ayahs: Ayah[]; more: boolean }
  >({ kind: 'idle' });

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && (state.kind === 'idle' || state.kind === 'error')) {
      setState({ kind: 'loading' });
      fetchAyahs(refText)
        .then((v) => setState({ kind: 'ok', ...v }))
        .catch(() => setState({ kind: 'error' }));
    }
  };

  return (
    <li>
      <button
        type="button"
        className="min-h-11 text-(--accent) underline underline-offset-2"
        aria-expanded={open}
        aria-controls={panel}
        onClick={toggle}
        data-testid="quran-toggle"
      >
        {open ? t('hide') : t('show')} <bdi dir="ltr">{localizeDigits(refText, locale)}</bdi>
      </button>
      <div id={panel} hidden={!open} data-testid="quran-verses" data-state={state.kind}>
        {state.kind === 'loading' ? <p>{t('loading')}</p> : null}
        {state.kind === 'error' ? <p>{t('error')}</p> : null}
        {state.kind === 'ok' ? (
          <>
            <ol className="space-y-2 border-s border-(--line) ps-3">
              {state.ayahs.map((a) => (
                <li key={a.n} data-ayah={a.n}>
                  <p lang="ar" dir="rtl" className="t-body text-(--fg)">
                    {a.ar}
                  </p>
                  {locale === 'en' && a.en ? (
                    <p lang="en" className="t-body-sm text-(--fg-muted)">
                      <bdi dir="ltr">{`${parseRef(refText).surah}:${a.n}`}</bdi> {a.en}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
            {state.more ? (
              <a
                href={quranUrl(refText)}
                target="_blank"
                rel="noreferrer"
                className="text-(--accent) underline underline-offset-2"
              >
                {t('more')}
              </a>
            ) : null}
            <p className="mt-1" data-testid="quran-credit">
              {t.rich('credit', {
                tanzil: (c) => (
                  <a
                    href="https://tanzil.net"
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    {c}
                  </a>
                ),
                api: (c) => (
                  <a
                    href="https://alquran.cloud/api"
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    {c}
                  </a>
                ),
              })}
            </p>
          </>
        ) : null}
      </div>
    </li>
  );
}
