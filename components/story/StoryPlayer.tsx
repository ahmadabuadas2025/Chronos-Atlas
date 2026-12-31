'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CertaintyBadge } from '@/components/ui/CertaintyBadge';
import { TimeText } from '@/components/shell/TimeText';
import { dirFor, type Locale } from '@/i18n/routing';
import { usePathname } from '@/i18n/navigation';
import { useMotion } from '@/lib/motion/settings';
import { sourceCountForms } from '@/lib/design/labels';
import { formatCount, formatNumber } from '@/lib/i18n/text';
import { useAtlas, useAtlasStoreApi } from '@/lib/store/provider';
import type { StoryStepView } from '@/lib/story/types';
import { STORY_HANDOFF, useStories } from './useStories';
import { ChevronIcon } from '@/components/ui/icons';

/** Seconds per step while the story plays by itself. */
const STEP_SECONDS = 7;

/**
 * Story mode (phase 12): a caption panel over the stage that walks through a story's steps.
 * Each step sets the time, the focus, the selected polity and the camera, and opens the event
 * in the Chronicle; its caption is the referenced record's own title and summary (sourced).
 * GSAP (loaded on first use) moves the captions and the progress bar; without motion the
 * captions just change and Play still advances on a timer.
 */
export function StoryPlayer() {
  const t = useTranslations('story');
  const locale = useLocale() as Locale;
  const rtl = dirFor(locale) === 'rtl';
  const stories = useStories();
  const store = useAtlasStoreApi();
  const open = useAtlas((s) => s.story);
  const focus = useAtlas((s) => s.focus);
  const motion = useMotion();
  const pathname = usePathname();
  const [auto, setAuto] = useState(false);
  const caption = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const onDeep = pathname.includes('deep-time');

  // A story started on the other page continues here.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORY_HANDOFF);
      if (!raw) return;
      sessionStorage.removeItem(STORY_HANDOFF);
      const s = JSON.parse(raw) as { id: string; step: number };
      store.getState().setStory(s);
    } catch {
      /* ignore */
    }
  }, [store]);

  const story = open && stories ? (stories.find((s) => s.id === open.id) ?? null) : null;
  const inZone = story ? (story.zone === 'deep') === onDeep : false;
  const step: StoryStepView | null =
    story && inZone ? story.steps[Math.min(open!.step, story.steps.length - 1)]! : null;
  const total = story?.steps.length ?? 0;
  const index = open?.step ?? 0;

  const go = useCallback(
    (to: number) => {
      const s = store.getState().story;
      if (!s || !story) return;
      if (to < 0 || to >= story.steps.length) {
        setAuto(false);
        return;
      }
      store.getState().setStory({ id: s.id, step: to });
    },
    [store, story],
  );
  const close = useCallback(() => {
    setAuto(false);
    store.getState().setStory(null);
  }, [store]);

  // Apply the step to the app: time, focus, polity, camera, event.
  useEffect(() => {
    if (!step) return;
    const s = store.getState();
    s.setPlaying(false);
    if (step.focus) s.setFocus(step.focus);
    s.setTime(step.time);
    if (step.polityId && step.ref.table !== 'events') s.setPolity(step.polityId);
    const at = step.camera ?? step.place;
    if (at && step.time.kind === 'year') s.flyTo(at.lon, at.lat);
    if (step.ref.table === 'events')
      s.openEvent(step.ref.id, { from: 'story', polity: step.polityId ?? null, focus: false });
  }, [step, store]);

  // Move focus into the panel when a story opens (and back to the menu when it closes).
  const wasOpen = useRef(false);
  useEffect(() => {
    if (step && !wasOpen.current) panel.current?.focus({ preventScroll: true });
    if (!step && wasOpen.current)
      document.querySelector<HTMLButtonElement>('[data-testid="story-menu"]')?.focus();
    wasOpen.current = !!step;
  }, [step]);

  // Caption transition and the autoplay progress bar (GSAP, only with motion on).
  useEffect(() => {
    if (!step) return;
    let cancelled = false;
    let timer = 0;
    let kill: (() => void) | null = null;
    const next = () => go(index + 1);
    if (!motion) {
      if (auto) timer = window.setTimeout(next, STEP_SECONDS * 1000);
      return () => clearTimeout(timer);
    }
    void import('gsap').then(({ gsap }) => {
      if (cancelled) return;
      const lines = caption.current?.querySelectorAll('[data-story-line]') ?? [];
      const tl = gsap.timeline();
      tl.fromTo(
        lines,
        { autoAlpha: 0, y: 14 },
        { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.09 },
      );
      if (bar.current) {
        gsap.set(bar.current, { scaleX: 0 });
        if (auto)
          tl.to(
            bar.current,
            { scaleX: 1, duration: STEP_SECONDS, ease: 'none', onComplete: next },
            0,
          );
      }
      kill = () => tl.kill();
    });
    return () => {
      cancelled = true;
      kill?.();
    };
  }, [step, auto, motion, go, index]);

  if (!story || !step) return null;
  const text = (x: { en: string; ar: string | null }) => x[locale] ?? x.en;
  const lang = (x: { en: string; ar: string | null }) => (x[locale] ? locale : 'en');

  return (
    <section
      ref={panel}
      tabIndex={-1}
      aria-label={text(story.title)}
      data-testid="story-player"
      data-story={story.id}
      data-step={step.id}
      className="surface-dark absolute inset-x-3 bottom-16 z-20 max-w-xl border border-(--line) bg-panel/95 p-4 shadow-lg sm:inset-x-auto sm:start-3"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
        else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          if ((e.target as HTMLElement).closest('input,textarea')) return;
          const forward = (e.key === 'ArrowRight') !== rtl;
          go(index + (forward ? 1 : -1));
          e.preventDefault();
        }
      }}
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="t-label text-(--accent)" lang={lang(story.title)}>
          {text(story.title)}
        </p>
        <p className="t-caption text-(--fg-muted)" data-testid="story-count">
          {t('step', { n: formatNumber(index + 1, locale), total: formatNumber(total, locale) })}
        </p>
      </div>
      <div className="mt-2 h-0.5 bg-(--line)" aria-hidden="true">
        <div
          ref={bar}
          className="h-full origin-[0_50%] bg-gold rtl:origin-[100%_50%]"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>
      <div ref={caption} aria-live="polite" className="mt-3">
        <p data-story-line className="t-caption text-(--fg-muted)">
          <TimeText time={step.time} locale={locale} options={{ hijri: focus === 'islam' }} />
        </p>
        <h2
          data-story-line
          className="t-display-md mt-1 text-(--fg)"
          lang={lang(step.title)}
          data-testid="story-title"
        >
          {text(step.title)}
        </h2>
        {step.summary ? (
          <p data-story-line className="t-body mt-1 text-(--fg)" lang={lang(step.summary)}>
            {text(step.summary)}
          </p>
        ) : null}
        <p data-story-line className="mt-2 flex flex-wrap items-center gap-2">
          <CertaintyBadge level={step.certainty} locale={locale} />
          <span className="t-caption text-(--fg-muted)">
            {formatCount(step.sourceIds.length, sourceCountForms, locale)}
          </span>
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <button
          type="button"
          className="t-label inline-flex min-h-11 items-center gap-1.5 border border-(--control-line) px-3 text-(--fg) hover:border-(--accent) disabled:opacity-50"
          onClick={() => go(index - 1)}
          disabled={index === 0}
          data-testid="story-prev"
        >
          <ChevronIcon to="start" />
          {t('prev')}
        </button>
        <button
          type="button"
          className="t-label min-h-11 border border-(--control-line) px-3 text-(--fg) hover:border-(--accent)"
          onClick={() => setAuto((a) => !a)}
          data-testid="story-play"
          data-playing={auto ? 'true' : 'false'}
        >
          {auto ? t('pause') : t('play')}
        </button>
        <button
          type="button"
          className="t-label inline-flex min-h-11 items-center gap-1.5 border border-(--control-line) px-3 text-(--fg) hover:border-(--accent) disabled:opacity-50"
          onClick={() => go(index + 1)}
          disabled={index >= total - 1}
          data-testid="story-next"
        >
          {t('next')}
          <ChevronIcon to="end" />
        </button>
        <button
          type="button"
          className="t-label ms-auto min-h-11 px-3 text-(--accent) underline-offset-4 hover:underline"
          onClick={close}
          data-testid="story-close"
        >
          {t('close')}
        </button>
      </div>
      <p className="t-caption mt-2 text-(--fg-muted)">{t('note')}</p>
    </section>
  );
}
