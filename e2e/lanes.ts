import type { BrowserContext } from '@playwright/test';

/** Every collapsible timeline lane open (the default leaves Markers and Rulers closed). */
export async function openAllLanes(context: BrowserContext, baseURL: string | undefined) {
  await context.addCookies([
    {
      name: 'chronos-lanes',
      value: 'v2:eras,civilizations,events,markers,prophets,rulers',
      url: baseURL ?? 'http://localhost:3100',
    },
  ]);
}
