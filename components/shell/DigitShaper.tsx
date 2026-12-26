'use client';

import { useLocale } from 'next-intl';
import { useEffect, useRef } from 'react';
import { hasArabicDigits, latinizeDigits, useDigitStyle } from '@/lib/i18n/digits';

/** Attributes read aloud or shown that may hold a number. */
const ATTRS = ['aria-label', 'aria-valuetext', 'title', 'placeholder', 'data-prev'];

function shapeText(node: Text) {
  const v = node.nodeValue;
  if (v && hasArabicDigits(v)) node.nodeValue = latinizeDigits(v);
}

function shapeElement(el: Element) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v && hasArabicDigits(v)) el.setAttribute(a, latinizeDigits(v));
  }
}

function shapeTree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return shapeText(root as Text);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  shapeElement(root as Element);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) shapeText(n as Text);
    else shapeElement(n as Element);
  }
}

/**
 * Latin digits in the Arabic UI (the digit setting): rewrites Arabic-Indic digits and number
 * separators to Latin in the page's text and in accessible attributes, then keeps every update
 * that way (a MutationObserver; a time label changing every frame costs a few characters).
 * Runs only after hydration, so server and client markup still match. Switching back to
 * Arabic-Indic reloads the view (the URL restores the same moment), as rewritten text cannot
 * be told apart from text that was Latin to begin with (Wikidata ids, dataset versions).
 */
export function DigitShaper() {
  const locale = useLocale();
  const style = useDigitStyle();
  const wasLatin = useRef(false);
  useEffect(() => {
    const on = locale === 'ar' && style === 'latn';
    if (!on) {
      if (wasLatin.current) window.location.reload();
      return;
    }
    wasLatin.current = true;
    shapeTree(document.body);
    const obs = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'characterData') shapeText(r.target as Text);
        else if (r.type === 'attributes') shapeElement(r.target as Element);
        else r.addedNodes.forEach(shapeTree);
      }
    });
    obs.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
    // The document title too.
    if (hasArabicDigits(document.title)) document.title = latinizeDigits(document.title);
    return () => obs.disconnect();
  }, [locale, style]);
  return null;
}
