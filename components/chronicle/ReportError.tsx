'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import type { Locale } from '@/i18n/routing';

/** Shown only when the site is built with NEXT_PUBLIC_ERROR_REPORTS=1 (and the route has its token). */
export const ERROR_REPORTS = process.env.NEXT_PUBLIC_ERROR_REPORTS === '1';

type State = 'idle' | 'sending' | 'sent' | 'limited' | 'failed';

/**
 * "Report an error" on a record: a native modal dialog (focus stays inside, Escape closes, focus
 * returns to the button) that files a GitHub issue through /api/report-error.
 */
export function ReportError({
  record,
  title,
  locale,
}: {
  record: string;
  title: string;
  locale: Locale;
}) {
  const t = useTranslations('chronicle.report');
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<State>('idle');
  const id = useId();
  if (!ERROR_REPORTS) return null;

  const close = () => {
    dialog.current?.close();
    opener.current?.focus();
  };

  async function submit(form: HTMLFormElement) {
    const f = new FormData(form);
    setState('sending');
    try {
      const r = await fetch('/api/report-error', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          record,
          title,
          message: String(f.get('message') ?? ''),
          source: String(f.get('source') ?? ''),
          page: `${location.pathname}${location.search}`,
          locale,
          website: String(f.get('website') ?? ''),
        }),
      });
      setState(r.status === 201 ? 'sent' : r.status === 429 ? 'limited' : 'failed');
      if (r.status === 201) form.reset();
    } catch {
      setState('failed');
    }
  }

  return (
    <>
      <button
        ref={opener}
        type="button"
        className="t-caption inline-flex min-h-11 w-fit items-center text-(--fg-muted) underline underline-offset-2 hover:text-(--accent)"
        onClick={() => {
          setState('idle');
          dialog.current?.showModal();
        }}
        data-testid="report-error"
      >
        {t('button')}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-title`}
        className="surface-dark m-auto w-[min(32rem,calc(100vw-2rem))] border border-(--line) bg-(--bg) p-4 text-(--fg) backdrop:bg-black/60"
        onClose={() => opener.current?.focus()}
      >
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          <h2 id={`${id}-title`} className="t-display-md">
            {t('title')}
          </h2>
          <p className="t-body-sm text-(--fg-muted)">
            {t('about')} <bdi>{title}</bdi>
          </p>
          <label className="t-label flex flex-col gap-1">
            {t('message')}
            <textarea
              name="message"
              required
              minLength={10}
              maxLength={2000}
              rows={5}
              className="t-body border border-(--control-line) bg-transparent p-2"
            />
          </label>
          <label className="t-label flex flex-col gap-1">
            {t('source')}
            <input
              name="source"
              type="url"
              maxLength={500}
              dir="ltr"
              className="t-body min-h-11 border border-(--control-line) bg-transparent px-2"
            />
          </label>
          {/* Honeypot for bots: hidden from people and assistive technology. */}
          <input
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hidden"
          />
          <p className="t-caption text-(--fg-muted)">{t('privacy')}</p>
          <p role="status" aria-live="polite" className="t-body-sm min-h-6">
            {state === 'idle' ? '' : t(`states.${state}`)}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={close}
              className="t-label min-h-11 border border-(--control-line) px-4"
            >
              {t('close')}
            </button>
            <button
              type="submit"
              disabled={state === 'sending'}
              className="t-label min-h-11 bg-(--accent) px-4 text-(--on-accent) disabled:opacity-60"
            >
              {t('send')}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
