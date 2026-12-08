/**
 * Frontend twin of `cloudflare/src/site-closed.ts`.
 *
 * Keep both files in sync: when `SITE_CLOSED` is `true` the UI shows the
 * closed screen on every route except `/admin`, and the API rejects all
 * non-owner requests with 503.
 */
export const SITE_CLOSED = true;
