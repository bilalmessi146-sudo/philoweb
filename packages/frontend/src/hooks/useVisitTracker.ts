import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { storedLevel, storedStream } from '../constants/curriculum';

const VISITOR_KEY = 'philo-visitor-id';
const TOUCH_KEY = 'philo-visitor-touched';
const HIT_INTERVAL_MS = 45_000;

/** Stable random id for this browser (no IP, no fingerprint). */
export function getVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_KEY);
    if (existing && /^[A-Za-z0-9-]{8,64}$/.test(existing)) return existing;
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    return `v-${Date.now().toString(36)}`;
  }
}

export function getGuestName(): string {
  try {
    return localStorage.getItem('philo-guest-name')?.trim() || '';
  } catch {
    return '';
  }
}

const lastHit = new Map<string, number>();

/** Fire-and-forget visit ping. Never blocks or breaks the UI. */
export function trackVisit(pathname: string, force = false): void {
  if (pathname.startsWith('/admin')) return;
  const now = Date.now();
  const previous = lastHit.get(pathname) ?? 0;
  if (!force && now - previous < HIT_INTERVAL_MS) return;
  lastHit.set(pathname, now);

  const level = storedLevel();
  const payload = {
    visitorId: getVisitorId(),
    path: pathname,
    referrer: document.referrer || '',
    name: getGuestName(),
    level,
    stream: storedStream(level),
  };

  fetch('/api/site/visit', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-Visitor-Id': payload.visitorId },
    body: JSON.stringify(payload),
    keepalive: true,
  })
    .then(async (response) => {
      if (response.ok) {
        try {
          localStorage.setItem(TOUCH_KEY, String(Date.now()));
        } catch {
          // ignore storage quota/private mode
        }
      } else if (response.status === 403) {
        const data = (await response.json().catch(() => null)) as { banned?: boolean; error?: string } | null;
        if (data?.banned) {
          window.dispatchEvent(
            new CustomEvent('site:banned', { detail: data.error || 'تم حظر دخولك إلى هذا الموقع نهائياً من طرف الإدارة.' }),
          );
        }
      }
    })
    .catch(() => {
      // offline or ad-blocker: tracking is best-effort only
    });
}

/** Tracks page views inside the app, once per route (throttled). */
export function useVisitTracker(): void {
  const { pathname } = useLocation();

  useEffect(() => {
    trackVisit(pathname);
  }, [pathname]);
}
