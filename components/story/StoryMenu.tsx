'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { BookIcon } from '@/components/ui/icons';
import type { Locale } from '@/i18n/routing';
import { usePathname, useRouter } from '@/i18n/navigation';
import { useAtlas, useAtlasStoreApi } from '@/lib/store/provider';
import { serializeTime } from '@/lib/url/state';
import { countForms } from '@/lib/i18n/catalog';
import { formatCount } from '@/lib/i18n/text';

const stepForms = countForms('count.storySteps');
import { STORY_HANDOFF, useStories } from './useStories';

/** "Stories" button in the timeline toolbar: lists the stories; choosing one starts it. */
export function StoryMenu() {
  const t = useTranslations('story');
  const locale = useLocale() as Locale;
  const stories = useStories();
  const store = useAtlasStoreApi();
  const focus = useAtlas((s) => s.focus);
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const onDeep = pathname.includes('deep-time');

  const loaded = stories !== null;
  // Focus the first story on open, or as soon as the list arrives if it was still loading.
  useEffect(() => {
    if (open && loaded) list.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [open, loaded]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!list.current?.parentElement?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const start = (id: string) => {
    const story = stories?.find((s) => s.id === id);
    if (!story) return;
    setOpen(false);
    store.getState().setPlaying(false);
    const here = story.zone === 'deep' ? onDeep : !onDeep && !pathname.includes('/country/');
    if (here) {
      store.getState().setStory({ id, step: 0 });
      return;
    }
    // The story lives on the other page: hand it over and go there at its first step.
    try {
      sessionStorage.setItem(STORY_HANDOFF, JSON.stringify({ id, step: 0 }));
    } catch {
      /* without storage the story simply does not continue after navigation */
    }
    const first = story.steps[0]!;
    router.push({
      pathname: story.zone === 'deep' ? '/deep-time' : '/',
      query: {
        t: serializeTime(first.time),
        ...((first.focus ?? focus) !== 'all' ? { focus: first.focus ?? focus } : {}),
      },
    });
  };

  return (
    <div className="relative">
      <Button
        ref={button}
        variant="secondary"
        className="px-0"
        aria-label={t('stories')}
        title={t('stories')}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        data-testid="story-menu"
      >
        <BookIcon />
      </Button>
      {open ? (
        <ul
          ref={list}
          id={menuId}
          aria-label={t('stories')}
          className="surface-dark absolute end-0 bottom-full z-30 mb-2 w-72 border border-(--line) bg-panel p-1 shadow-lg"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              button.current?.focus();
            }
          }}
        >
          {stories === null ? (
            <li className="t-body-sm p-3 text-(--fg-muted)">{t('loading')}</li>
          ) : stories.length === 0 ? (
            <li className="t-body-sm p-3 text-(--fg-muted)">{t('none')}</li>
          ) : (
            stories.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="t-body block min-h-11 w-full px-3 py-2 text-start text-(--fg) hover:bg-(--bg) hover:text-(--accent-strong)"
                  onClick={() => start(s.id)}
                  data-story={s.id}
                  lang={s.title[locale] ? locale : 'en'}
                >
                  {s.title[locale] ?? s.title.en}
                  <span className="t-caption block text-(--fg-muted)">
                    {formatCount(s.steps.length, stepForms, locale)}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
