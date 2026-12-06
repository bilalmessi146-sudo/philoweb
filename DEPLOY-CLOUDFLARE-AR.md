# نشر Bilal Philo على Cloudflare + Turso (مجاني للأبد، بدون بطاقة بنكية)

```
   GitHub  ─────────►  Cloudflare  ─────────►  Turso
  (الكود)             (Worker واحد)           (قاعدة البيانات)
                    API + الواجهة معاً
```

- **GitHub**: يحفظ الكود، وكل `push` يُحدّث الموقع تلقائياً.
- **Cloudflare Worker**: يشغّل الـ API (`/api/*`) ويعرض الواجهة (Static Assets) من نفس النطاق.
- **Turso**: قاعدة البيانات SQLite في السحابة — البيانات تبقى محفوظة حتى لو تغيّر أي شيء آخر.

> الجداول والبيانات الأولية تُنشأ **تلقائياً** عند أول طلب API. لا حاجة لكتابة أي SQL يدوياً.
> الصور المرفوعة تُحفظ داخل Turso — لا حاجة لـ R2 ولا لأي بطاقة بنكية.

---

## الخطوة 1 — إنشاء قاعدة Turso (5 دقائق)

1. ادخل إلى: https://app.turso.tech
2. اضغط **Login** ثم اختر الدخول بـ **GitHub** (نفس حسابك).
3. اضغط **Create Database**.
   - الاسم: `philo`
   - المنطقة (Location): اختر الأقرب للمغرب، مثال: **Europe West (London)**.
4. اضغط **Create**.
5. انسخ قيمتين مهمتين:
   - **Database URL**: يبدأ بـ `libsql://`
   - **Auth Token**: من زر **`...`** بجانب القاعدة ← **Create Token** ← انسخ التوكن.

## الخطوة 2 — دفع الكود إلى GitHub

افتح **GitHub Desktop** ← مستودعك `philo-`:

1. ستظهر ملفات معدّلة وجديدة ومحذوفة (منها `cloudflare/`، `wrangler.toml`، وحذف ملفات النسخ القديمة في `packages/backend/src/db/`).
   - ⚠️ تأكد أن `.env` **غير ظاهر** في القائمة (مستثنى تلقائياً — لا ترفعه أبداً).
2. في خانة الـ Summary اكتب: `Cloudflare Worker + Turso deployment`
3. اضغط **Commit to main** ثم **Push origin**.

## الخطوة 3 — إعدادات البناء في Cloudflare (تغيير واحد مهم)

في مشروعك (**philoweb** ← Worker) اذهب إلى **Settings** وابحث عن قسم Build:

| الإعداد | القيمة |
|---|---|
| **Build command** | `npm run build:frontend` |
| **Deploy command** | `npx wrangler deploy` ← اتركه كما هو |
| **Root directory** | `/` ← اتركه كما هو |

> ⚠️ هذا هو إصلاح الخطأ الذي ظهر لك: أمر البناء القديم `npm run build` كان يبني الـ backend القديم أيضاً فيفشل. الآن يُبنى الـ frontend فقط، ثم يتولى `wrangler deploy` رفع الـ Worker + الواجهة معاً حسب `wrangler.toml`.

## الخطوة 4 — متغيرات البيئة في Cloudflare (مهم!)

في نفس المشروع: **Settings** ← **Variables & Secrets** ← قسم **Production** ← أضف:

| الاسم | القيمة | من أين؟ |
|---|---|---|
| `TURSO_DATABASE_URL` | `libsql://...` | من Turso (الخطوة 1) |
| `TURSO_AUTH_TOKEN` | التوكن الذي نسخته | من Turso (الخطوة 1) |
| `JWT_SECRET` | سلسلة طويلة عشوائية (40+ حرف) | اخترعها أنت، واحتفظ بها |
| `GEMINI_API_KEY` | نفس مفتاح Gemini في ملف `.env` المحلي | ملف `.env` عندك محلياً |
| `GEMINI_MODEL` (اختياري) | نفس قيمة `GEMINI_MODEL` في `.env` إن وُجدت | ملف `.env` المحلي |

> ⚠️ لا تضع هذه القيم في GitHub أبداً — فقط هنا في لوحة Cloudflare.
> بعد إضافة المتغيرات أعد النشر: من **Deployments** اضغط **Retry build**.

## الخطوة 5 — النشر والتجربة

1. بعد الـ Push يبني Cloudflare تلقائياً (1–3 دقائق). تتبّع الحالة من **Deployments**.
2. افتح رابط الـ Worker: `https://philoweb.<حسابك>.workers.dev`
3. سجّل حساباً جديداً (القاعدة فارغة — الحسابات المحلية القديمة لا تنتقل).
4. جرّب: إرسال مقال **نصي** أولاً، انتظر اكتمال التصحيح، ثم جرّب بملف **صورة**.

### إذا فشل النشر مرة أخرى

- افتح **Deployments** ← النشر الفاشل ← اقرأ آخر أسطر الـ **Build log**.
- الواجهة تظهر لكن الـ API يعيد خطأ 500: راجع متغيرات البيئة (الخطوة 4) — خصوصاً `TURSO_DATABASE_URL` و`TURSO_AUTH_TOKEN` — ثم **Retry build**.

## حدود الخطة المجانية (تكفي لمشروعك)

| الخدمة | المجاني |
|---|---|
| Cloudflare Workers | ‏100,000 طلب / يوم |
| Turso | حتى 100 قاعدة، 5 GB تخزين، 10M كتابة / شهر |
| Gemini | حسب مفتاحك (حصة مجانية من Google AI Studio) |

## ملاحظات

- **النطاق المخصص (اختياري لاحقاً)**: من إعدادات الـ Worker ← **Domains & Routes** ← أضف دومينك، وسيتولى Cloudflare شهادة HTTPS مجاناً.
- **التطوير المحلي**: انسخ `.dev.vars.example` إلى `.dev.vars` واملأه، ثم `npx wrangler dev`.
- الكود القديم (Express) يبقى في `packages/backend` للاستعمال المحلي؛ نسخة Cloudflare في `cloudflare/src/worker.ts` (+ `wrangler.toml`).
