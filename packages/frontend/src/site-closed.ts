/**
 * Frontend twin of `cloudflare/src/site-closed.ts`.
 *
 * Keep both files in sync: when `SITE_CLOSED` is `true` the UI shows the
 * closed screen on every route, including `/admin`, and the API rejects every
 * request with 503 except `/api/health`.
 */
export const SITE_CLOSED = true;
