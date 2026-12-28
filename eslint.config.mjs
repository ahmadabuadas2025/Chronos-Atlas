import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

/**
 * Logical CSS only (CLAUDE.md): no Tailwind classes or inline styles that name a physical side,
 * so every layout mirrors in Arabic. Use ms/me/ps/pe, start/end, border-s/e, rounded-s/e,
 * text-start/end. A physical transform that is undone in RTL (`-translate-x-1/2
 * rtl:translate-x-1/2`) is allowed. app/globals.css is checked by lib/design/logicalCss.test.ts.
 */
const PHYSICAL_CLASS =
  '/(^|[\\s:"\'`])-?(m[lr]|p[lr]|border-[lr]|rounded-[lr]|rounded-[tb][lr]|scroll-[mp][lr])-(\\d|px|auto|full|none|\\[)|(^|[\\s:"\'`])-?(left|right)-(\\d|px|auto|full|\\[)|(^|[\\s:"\'`])(text|float|clear)-(left|right)([\\s"\'`]|$)|(^|[\\s:"\'`])(border|rounded)-[lr]([\\s"\'`]|$)/';
const PHYSICAL_STYLE =
  '/^(left|right|marginLeft|marginRight|paddingLeft|paddingRight|borderLeft|borderRight|borderLeftWidth|borderRightWidth|borderLeftColor|borderRightColor|borderTopLeftRadius|borderTopRightRadius|borderBottomLeftRadius|borderBottomRightRadius)$/';
const MESSAGE =
  'Physical left/right CSS: use logical classes or properties (start/end, ms/me, ps/pe).';

const config = [
  {
    ignores: [
      '.next/**',
      '.next-*/**',
      'node_modules/**',
      'next-env.d.ts',
      'coverage/**',
      'agents/**',
    ],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript', 'prettier'),
  {
    files: ['app/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: `Literal[value=${PHYSICAL_CLASS}]`, message: MESSAGE },
        { selector: `TemplateElement[value.raw=${PHYSICAL_CLASS}]`, message: MESSAGE },
        {
          selector: `JSXAttribute[name.name='style'] Property[key.name=${PHYSICAL_STYLE}]`,
          message: MESSAGE,
        },
        {
          selector:
            "JSXAttribute[name.name='style'] Property[key.name='textAlign'][value.value=/^(left|right)$/]",
          message: MESSAGE,
        },
      ],
    },
  },
];

export default config;
