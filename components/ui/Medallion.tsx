export interface MedallionProps {
  /** The name, in the reader's language. */
  name: string;
  /** Honorific shown after the name (ﷺ, عليه السلام, رضي الله عنه). */
  honorific?: string;
  size?: 'md' | 'lg';
}

const sizes = { md: 'size-48', lg: 'size-60' } as const;
const ARABIC_SCRIPT = /[؀-ۿﭐ-﷿ﹰ-﻿]/;

/**
 * Calligraphic name medallion. Used in place of any image for prophets:
 * by design this component has no image prop.
 */
export function Medallion({ name, honorific, size = 'md' }: MedallionProps) {
  return (
    <figure className={`relative grid shrink-0 place-items-center text-(--accent) ${sizes[size]}`}>
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 size-full"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="50" cy="50" r="44.5" fill="none" stroke="currentColor" strokeWidth="0.5" />
        {/* Eight-pointed star (two squares), an Islamic geometric frame. */}
        <g fill="none" stroke="currentColor" strokeWidth="0.6" opacity="0.55">
          <rect x="21" y="21" width="58" height="58" />
          <rect x="21" y="21" width="58" height="58" transform="rotate(45 50 50)" />
        </g>
        <circle cx="50" cy="50" r="34" fill="var(--bg)" stroke="currentColor" strokeWidth="0.6" />
      </svg>
      <figcaption className="relative max-w-[66%] text-center leading-tight">
        <span className="t-display-md block tracking-[1px] text-(--fg) [&:lang(en)]:text-base">
          {name}
        </span>
        {honorific ? (
          // Arabic-script honorifics (ﷺ) need an Arabic font even in English text.
          <span
            lang={ARABIC_SCRIPT.test(honorific) ? 'ar' : undefined}
            // ﷺ is a single wide ligature that is unreadable at body size.
            className={`block text-(--accent) ${honorific === 'ﷺ' ? 'text-3xl leading-none' : 't-body-sm'}`}
          >
            {honorific}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
