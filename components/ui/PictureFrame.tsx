import type { Locale } from '@/i18n/routing';
import { uiLabels } from '@/lib/design/labels';
import { InkImage } from './InkImage';

export interface PictureFrameProps {
  src: string;
  alt: string;
  caption: string;
  /** Required: who made it / where it comes from. */
  credit: string;
  /** Required: e.g. "Public domain", "CC BY-SA 4.0". */
  license: string;
  licenseUrl?: string;
  width: number;
  height: number;
  locale: Locale;
}

/** An image in a bronze double frame, always with caption, credit and license. */
export function PictureFrame({
  src,
  alt,
  caption,
  credit,
  license,
  licenseUrl,
  width,
  height,
  locale,
}: PictureFrameProps) {
  return (
    <figure className="max-w-sm">
      <div className="border-4 border-double border-(--line) p-1.5">
        <InkImage
          src={src}
          alt={alt}
          width={width}
          height={height}
          className="block h-auto w-full"
        />
      </div>
      <figcaption className="mt-2">
        <span className="t-body-sm block text-(--fg)">{caption}</span>
        <span className="t-caption block text-(--fg-muted)">
          {uiLabels.credit[locale]}: {credit} · {uiLabels.license[locale]}:{' '}
          {licenseUrl ? (
            <a href={licenseUrl} className="underline underline-offset-2 hover:text-(--accent)">
              {license}
            </a>
          ) : (
            license
          )}
        </span>
      </figcaption>
    </figure>
  );
}
