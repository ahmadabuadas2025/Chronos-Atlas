import { notFound } from 'next/navigation';

/**
 * Any unknown path under a locale (/ar/no-such-page): the locale's not-found page, inside the
 * locale layout (lang, dir="rtl" in Arabic, fonts), not the bare root 404.
 */
export default function CatchAll() {
  notFound();
}
