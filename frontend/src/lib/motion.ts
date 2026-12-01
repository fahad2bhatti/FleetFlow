/* ------------------------------------------------------------------
   Smooth motion helpers for the landing page.

   Scroll-linked animations feel jerky when they jump straight to the
   scroll position (mouse wheels move in big steps). Here every value
   "chases" its target with a time-based ease, so wheel steps turn into
   one smooth glide. One requestAnimationFrame loop drives everything
   and stops itself when all values have settled.
------------------------------------------------------------------ */
import { useEffect, type RefObject } from 'react';

export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

interface Item {
  target: () => number;
  apply: (v: number) => void;
  cur: number;
}

const items = new Set<Item>();
let raf = 0;
let prev = 0;
let listening = false;
let reduce = false;
const TAU = 120; // ms – how "soft" the follow is (bigger = smoother, slower)

function tick(now: number) {
  const dt = prev ? Math.min(64, now - prev) : 16;
  prev = now;
  const k = reduce ? 1 : 1 - Math.exp(-dt / TAU);
  let moving = false;
  items.forEach((it) => {
    const tg = it.target();
    let v = it.cur + (tg - it.cur) * k;
    if (Math.abs(tg - v) < 0.0004) v = tg;
    else moving = true;
    if (v !== it.cur) {
      it.cur = v;
      it.apply(v);
    }
  });
  if (moving) raf = requestAnimationFrame(tick);
  else {
    raf = 0;
    prev = 0;
  }
}

export function kick() {
  if (!raf && items.size) raf = requestAnimationFrame(tick);
}

function listen() {
  if (listening) return;
  listening = true;
  reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', kick);
}

function unlisten() {
  if (items.size || !listening) return;
  listening = false;
  window.removeEventListener('scroll', kick);
  window.removeEventListener('resize', kick);
  cancelAnimationFrame(raf);
  raf = 0;
  prev = 0;
}

/**
 * Register a scroll-scrubbed value. `target` reads the current goal
 * (usually from getBoundingClientRect), `apply` writes the smoothed
 * value (usually a CSS custom property).
 */
export function useScrub(target: () => number, apply: (v: number) => void) {
  useEffect(() => {
    const it: Item = { target, apply, cur: target() };
    apply(it.cur);
    items.add(it);
    listen();
    kick();
    return () => {
      items.delete(it);
      unlisten();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** Writes a number into a CSS variable, skipping writes that change nothing. */
export function cssVar(el: HTMLElement | null | undefined, name: string, v: number) {
  if (!el) return;
  const s = v.toFixed(4);
  if (el.style.getPropertyValue(name) !== s) el.style.setProperty(name, s);
}

const vh = () => window.innerHeight || 1;

/** 0 → 1 while a tall (pinned) section scrolls past its sticky child. */
export function pinProgress(el: HTMLElement | null) {
  if (!el) return 0;
  const r = el.getBoundingClientRect();
  const span = r.height - vh();
  return span > 0 ? clamp(-r.top / span) : 0;
}

/** 0 → 1 while the element's top moves from `from`×viewport to `to`×viewport. */
export function enterProgress(el: HTMLElement | null, from = 1, to = 0.35) {
  if (!el) return 0;
  const r = el.getBoundingClientRect();
  return clamp((vh() * from - r.top) / (vh() * (from - to)));
}

/** 0 when the element is just below the screen, 1 when it has just left the top. */
export function throughProgress(el: HTMLElement | null) {
  if (!el) return 0;
  const r = el.getBoundingClientRect();
  return clamp((vh() - r.top) / (vh() + r.height));
}

/** Smooth, eased scroll to a page position (cancels if the user scrolls). */
export function smoothScrollTo(top: number, ms = 1100) {
  const start = window.scrollY;
  const dist = top - start;
  if (Math.abs(dist) < 2) return;
  if (reduce) {
    window.scrollTo({ top, behavior: 'instant' as ScrollBehavior });
    return;
  }
  const t0 = performance.now();
  let stop = false;
  const cancel = () => {
    stop = true;
  };
  window.addEventListener('wheel', cancel, { once: true, passive: true });
  window.addEventListener('touchstart', cancel, { once: true, passive: true });
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const step = (now: number) => {
    if (stop) return;
    const p = Math.min(1, (now - t0) / ms);
    window.scrollTo({ top: start + dist * ease(p), behavior: 'instant' as ScrollBehavior });
    if (p < 1) requestAnimationFrame(step);
    else {
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchstart', cancel);
    }
  };
  requestAnimationFrame(step);
}

/** Adds the class "in" once an element scrolls into view (for CSS reveals). */
export function useReveal(root: RefObject<HTMLElement | null>, selector = '.rv') {
  useEffect(() => {
    const host = root.current;
    if (!host) return;
    document.documentElement.classList.add('js-ready');
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add('in');
          io.unobserve(e.target);
        }),
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    );
    host.querySelectorAll(selector).forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      document.documentElement.classList.remove('js-ready');
    };
  }, [root, selector]);
}
