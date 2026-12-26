'use client';

import { useEffect, useState } from 'react';
import type { StoryView } from '@/lib/story/types';

let cache: Promise<StoryView[]> | null = null;

/** Published stories (GET /api/stories, built with the site); null while loading. */
export function useStories(): StoryView[] | null {
  const [stories, setStories] = useState<StoryView[] | null>(null);
  useEffect(() => {
    cache ??= fetch('/api/stories')
      .then((r) => (r.ok ? (r.json() as Promise<StoryView[]>) : []))
      .catch(() => {
        cache = null;
        return [];
      });
    let live = true;
    void cache.then((s) => live && setStories(s));
    return () => {
      live = false;
    };
  }, []);
  return stories;
}

/** Hand-over key: a story started on the other page continues after navigation. */
export const STORY_HANDOFF = 'chronos-story';
