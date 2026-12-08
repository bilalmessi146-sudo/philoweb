/**
 * Master kill switch for the whole site (online).
 *
 * When `SITE_CLOSED` is `true`:
 *   - `worker.ts` answers every request (HTML, assets, API) with an empty 404,
 *     so the site genuinely does not work online;
 *   - the API middleware is a second layer of defence and answers 503;
 *   - the cron sweep is disabled.
 *
 * Nothing is deleted: student data, corrections, the owner account and the
 * code stay intact. To reopen the site, set this back to `false` (and the
 * matching flag in `packages/frontend/src/site-closed.ts`) and push to `main`.
 */
export const SITE_CLOSED = true;
