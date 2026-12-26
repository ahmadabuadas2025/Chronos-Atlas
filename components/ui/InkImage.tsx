'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * A credited picture that appears like ink soaking into parchment once it has loaded
 * (phase 12; CSS `.fx-ink`, only with motion on). Without motion it simply shows.
 */
export function InkImage(props: {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  // A cached image may finish loading before React attaches onLoad.
  useEffect(() => {
    if (ref.current?.complete) setLoaded(true);
  }, []);
  return (
    // Plain img: sources are mixed (local, Wikimedia), and we never crop credited art.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={props.src}
      alt={props.alt}
      width={props.width}
      height={props.height}
      className={`fx-ink ${props.className ?? ''}`}
      data-loaded={loaded ? 'true' : 'false'}
      onLoad={() => setLoaded(true)}
      onError={() => setLoaded(true)}
      loading="lazy"
    />
  );
}
