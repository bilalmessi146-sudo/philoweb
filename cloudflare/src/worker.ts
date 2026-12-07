import app from './index.js';
import type { Env } from './env.js';
import { processStuckAssignments } from './routes/assignments.js';

/**
 * Worker entry point (deployed by Cloudflare Workers Builds via
 * `npx wrangler deploy` — see wrangler.toml in the repository root).
 *
 * - /api/*     -> the Hono API app (Turso database + Gemini AI)
 * - everything -> the built React frontend served from Workers Static Assets
 *                 (wrangler.toml handles the SPA fallback to index.html)
 */
export default {
  fetch(request: Request, env: Env, ctx: unknown) {
    const { pathname } = new URL(request.url);

    if (pathname.startsWith('/api/')) {
      return app.fetch(request, env, ctx as Parameters<typeof app.fetch>[2]);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return app.fetch(request, env, ctx as Parameters<typeof app.fetch>[2]);
  },

  // Every minute: finish any assignment left pending/stuck (e.g. the browser
  // was closed mid-correction). HTTP processing is synchronous now, so this
  // is only a backstop. Cron invocations get a 15-minute wall-clock budget.
  async scheduled(_controller: unknown, env: Env) {
    await processStuckAssignments(env);
  },
};
