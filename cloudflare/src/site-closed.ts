/**
 * Master kill switch for the whole site (online).
 *
 * When `SITE_CLOSED` is `true`:
 *   - every `/api/*` route answers 503 except `/api/health`, `/api/site/status`
 *     and the owner panel under `/api/admin/*`;
 *   - the frontend shows a "site is temporarily closed" screen for every route
 *     except `/admin`.
 *
 * Student data, corrections and owner access are NOT touched. To reopen the
 * site, set this back to `false` (and the matching flag in
 * `packages/frontend/src/site-closed.ts`) and push to `main`.
 */
export const SITE_CLOSED = true;
