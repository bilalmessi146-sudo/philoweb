# AGENTS.md — Bilal Philo (دليل إلزامي لأي نموذج/مساعد يعمل على هذا المشروع)

> Read this file before changing anything. It explains how this project is
> deployed and the rules that must never be broken.

## 1. What this project is

A philosophy-essay correction platform for the Moroccan Baccalaureate
(4/5/5/3/3 methodology). Arabic UI (RTL), Gemini for OCR + grading.

- **Live site:** https://philoweb.bilalmessi146.workers.dev
- **Repo:** `C:\Users\bilal\Documents\philo web 2 alpha\philo-corrector`
- **GitHub remote:** `https://github.com/bilalmessi146-sudo/philoweb.git` (branch `main`)
- **Hosting:** Cloudflare **Worker** named `philoweb` (Workers Builds, free plan)
- **Database:** Turso (libsql) database `philo`, hosted, persistent

## 2. THE DEPLOY RULE (most important)

**Deployment = `git push` to `main`.** Cloudflare watches GitHub and builds +
deploys automatically in ~1–3 minutes. There is **no separate deploy button**
and **nothing to do in the Cloudflare dashboard**.

So: after changing code, the agent must push by itself. The user does **not**
want to press anything, open GitHub Desktop, or run commands manually.

### How to push (works even though `git` is not on PATH)

Option A — the project's one-click updater (does commit + push, safe):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "C:\Users\bilal\Documents\philo web 2 alpha\philo-corrector\update-site.ps1"
```

Option B — direct git (GitHub Desktop's bundled binary, credentials are stored
in Windows Credential Manager so no login prompt appears):

```powershell
$git = (Get-ChildItem "$env:LOCALAPPDATA\GitHubDesktop" -Directory -Filter "app-*" |
        Sort-Object Name -Descending | Select-Object -First 1).FullName +
        "\resources\app\git\cmd\git.exe"
& $git -C "C:\Users\bilal\Documents\philo web 2 alpha\philo-corrector" add -A
& $git -C "C:\Users\bilal\Documents\philo web 2 alpha\philo-corrector" commit -m "message"
& $git -C "C:\Users\bilal\Documents\philo web 2 alpha\philo-corrector" push origin main
```

If the push is rejected because the remote is ahead, fetch and `pull --rebase`
(never force push). After pushing, tell the user the change is live in 1–3
minutes and that they only need to refresh the page (F5).

### What is automatic and what is not

| Change | Needs a push/deploy? |
|---|---|
| Frontend/backend code, prompts, model fallback list | ✅ yes |
| Gemini key / Turso token / `JWT_SECRET` / `GEMINI_MODEL` (Cloudflare variables) | ❌ no — saving the variable redeploys by itself |
| Student data / assignments / corrections | ❌ no — stored in Turso automatically |

## 3. Never break these rules

1. **Never commit, print, screenshot or paste secrets.** `.env` and `.dev.vars`
   are git-ignored — keep it that way. Secrets live only in Cloudflare
   *Variables and secrets*: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`,
   `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`.
   - The exact name is `TURSO_AUTH_TOKEN` (a past typo `TURSO_AUTH_TOKE`
     silently broke the whole database layer; symptom: `/api/health` = 200 but
     every DB route = 500).
2. **Never use `git push --force`, `reset --hard`, `clean -fdx`, or delete the
   Turso database.** The user's real data (accounts, essays) lives there.
3. **Never change the UI/design or existing features unless explicitly asked.**
   The current interface is final and approved.
4. **Do not add paid services, R2 buckets, or anything requiring a credit card.**
   The whole stack must stay on free tiers.
5. Keep the Worker name `philoweb` and the `wrangler.toml` shape; asset dir is
   `packages/frontend/dist`, SPA fallback enabled.

## 4. Architecture map

```
wrangler.toml                  Worker config: entry, assets, cron every minute
cloudflare/src/worker.ts       Entry: /api/* -> Hono, everything else -> env.ASSETS
cloudflare/src/index.ts        Hono app, rate limit, route mounting, errors
cloudflare/src/db.ts           Turso client + Db class + schema DDL + auto-seed
cloudflare/src/auth.ts         PBKDF2 (WebCrypto) + HS256 JWT + cookie/guest mode
cloudflare/src/gemini.ts       Gemini prompts, schemas, model fallback chain
cloudflare/src/routes/*.ts     auth, assignments, corrections, knowledge, settings
cloudflare/src/seed-data.ts    GENERATED — regenerate, never hand-edit
cloudflare/src/env.ts          Env bindings type
packages/frontend/             Vite + React UI (build -> packages/frontend/dist)
packages/backend/              Legacy Express server, LOCAL ONLY, not deployed
scripts/extract-seed.mjs       Regenerates seed-data.ts from the legacy backend
scripts/smoke-cloudflare.ts    Route smoke test (health / 404 / validation)
scripts/test-gemini-key.mjs    Key connectivity diagnostic (reads .env, no output of key)
scripts/test-turso.mjs         Turso connectivity diagnostic
update-site.ps1 / .cmd         One-click commit + push (the user's shortcut)
DEPLOY-CLOUDFLARE-AR.md        Arabic deployment guide
```

### Cloudflare constraints that shape the code

- Free plan: **10 ms CPU** per request (network wait excluded), **50
  subrequests** per request, and `waitUntil` background work is capped at
  **~30 s**. Therefore grading/OCR is awaited **inside** the HTTP request
  (clients wait 30–90 s), and a **cron sweep every minute** finishes anything
  left pending. Do not move grading back into `waitUntil`.
- No `node:fs`, `sharp`, `tesseract`, `bcryptjs` or `jsonwebtoken` in the
  Worker bundle — they do not run on Workers.
- Uploads (images/PDFs) are stored as base64 in Turso (`file_uploads.file_data`),
  not R2 (R2 activation demands a payment method).

## 5. Before every push (3 checks, ~1 minute)

```powershell
cd "C:\Users\bilal\Documents\philo web 2 alpha\philo-corrector"
npm run build:frontend
npx tsc -p cloudflare/tsconfig.json --noEmit
npx tsx scripts/smoke-cloudflare.ts
```

Optional but useful: `npx wrangler deploy --dry-run --outdir "$env:TEMP\philo-dryrun"`.

## 6. Verify after deploy

```powershell
Invoke-WebRequest "https://philoweb.bilalmessi146.workers.dev/api/health" -UseBasicParsing
```

Expect `200 {"status":"ok",...}`. A build failure on Cloudflare keeps the last
working deployment live, so the site never goes down; the dashboard's
`Deployments` tab shows the new build status.

## 7. Environment / local development

- `.env` (local only, ignored by git) holds the real key values used by the
  diagnostic scripts and the legacy Express server.
- `npm run build:frontend` is the build command configured in Cloudflare
  (not `npm run build` — that one also builds the legacy backend).
- Deploy command in Cloudflare is `npx wrangler deploy`, root directory `/`.

## 8. للمستخدم (بالعربية)

- أي تعديل تطلبه → أعدّله، أفحصه، وأدفعه أنا إلى GitHub مباشرة. لا تحتاج
  فتح GitHub Desktop ولا الضغط على أي زر. الموقع يتحدّث وحده بعد 1–3 دقائق
  (اضغط F5 فقط لرؤية النسخة الجديدة).
- بديل يدوي: انقر نقراً مزدوجاً على اختصار **Bilal Philo - Update** على سطح
  المكتب.
- تغيير المفتاح أو النموذج (`GEMINI_MODEL`) يتم في Cloudflare فقط، ولا يحتاج
  أي دفع إلى GitHub.
- لا تحذف قاعدة Turso ولا تغيّر اسم المتغير `TURSO_AUTH_TOKEN`.
