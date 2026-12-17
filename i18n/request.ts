import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { arMessages, enMessagesTree } from '@/lib/i18n/catalog';
import { routing } from './routing';

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  // messages/ar.json stores { en, ar, reviewed } per key; next-intl gets the Arabic only.
  return { locale, messages: locale === 'ar' ? arMessages : enMessagesTree };
});
