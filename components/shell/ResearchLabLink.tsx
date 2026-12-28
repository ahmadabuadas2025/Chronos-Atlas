'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { ADMIN_HINT_COOKIE } from '@/lib/auth/admin';

/**
 * "Research Lab" (chronos-research-crew), for signed-in admins only. Visitors make no request:
 * only a browser that signed in (the readable hint cookie) asks /api/admin/me, and the link
 * comes from the server after it has checked the session and the allowlist.
 */
export function ResearchLabLink({ className = '' }: { className?: string }) {
  const t = useTranslations('header');
  const [lab, setLab] = useState<string | null>(null);
  useEffect(() => {
    if (!document.cookie.split('; ').includes(`${ADMIN_HINT_COOKIE}=1`)) return;
    let live = true;
    fetch('/api/admin/me', { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((me: { admin?: boolean; researchLab?: string | null } | null) => {
        if (live && me?.admin && me.researchLab) setLab(me.researchLab);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  if (!lab) return null;
  return (
    <a
      href={lab}
      target="_blank"
      rel="noopener noreferrer"
      className={`t-label inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-full border border-(--accent) px-3 text-(--accent) hover:bg-bronze ${className}`}
      data-testid="research-lab"
    >
      {t('researchLab')}
      <span className="sr-only"> {t('opensInNewTab')}</span>
    </a>
  );
}
