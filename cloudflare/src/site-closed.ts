/**
 * Master kill switch for the whole site (online).
 *
 * When `SITE_CLOSED` is `true`:
 *   - every `/api/*` route answers 503 except `/api/health`;
 *   - the frontend shows a "site is temporarily closed" screen on every route,
 *     including `/admin`.
 *
 * Nothing is deleted: student data, corrections and the owner account stay in
 * the database. To reopen the site, set this back to `false` (and the matching
 * flag in `packages/frontend/src/site-closed.ts`) and push to `main`.
 */
export const SITE_CLOSED = true;
