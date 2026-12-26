import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Logical CSS only (the lint rule in eslint.config.mjs covers classes and inline styles; this
 * covers the stylesheet): no property or value that names a physical side.
 */
describe('app/globals.css uses logical properties only', () => {
  const css = readFileSync(join(__dirname, '../../app/globals.css'), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );
  it('has no left/right properties, margins, paddings, borders or text alignment', () => {
    const physical =
      /(^|[;{\s])(left|right|margin-left|margin-right|padding-left|padding-right|border-left[\w-]*|border-right[\w-]*|border-(top|bottom)-(left|right)-radius|scroll-margin-(left|right)|scroll-padding-(left|right))\s*:|text-align\s*:\s*(left|right)|float\s*:\s*(left|right)/m;
    expect(css.match(physical)?.[0] ?? null).toBeNull();
  });
});
