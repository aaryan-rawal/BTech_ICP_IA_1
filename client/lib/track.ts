'use client';

export type TrackablePublicEvent =
  | { type: 'RESUME_DOWNLOAD' }
  | { type: 'PROJECT_CLICK'; projectId: string };

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === 'true';
const API_BASE = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

/**
 * Fires anonymous public analytics events without blocking navigation.
 * Uses navigator.sendBeacon when available so clicks opening external tabs
 * or downloading PDFs never drop telemetry requests on page unload.
 */
export function trackPublicEvent(slug: string, payload: TrackablePublicEvent): void {
  if (typeof window === 'undefined' || !slug) return;
  if (USE_MOCK || !API_BASE) return;

  const endpoint = `${API_BASE}/public/portfolios/${encodeURIComponent(slug)}/events`;
  const body = JSON.stringify(payload);

  try {
    if (typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      const queued = navigator.sendBeacon(endpoint, blob);
      if (queued) return;
    }

    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Analytics must never interrupt user navigation or resume downloads.
  }
}
