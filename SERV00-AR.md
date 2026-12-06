# نشر Bilal Philo على serv00.com (مجاني 100% — بدون بطاقة)

هذا الدليل يشرح رفع المنصة على **serv00.com**: استضافة مجانية للأبد، 3 GB مساحة، Node.js،
PostgreSQL/MySQL، SSH، شهادة SSL مجانية، ولا تطلب أي بطاقة بنكية.

> الحزمة الجاهزة تُنشأ بالأمر:
> ```bash
> npm run build
> npm run pack:serv00
> ```
> الناتج في المجلد **`dist-serv00/`**.

---

## 0. التسجيل (مرة واحدة)

1. افتح <https://www.serv00.com/register-account/>
2. الدولة: **Morocco**.
3. اسم الحساب (`login`) سيصبح نطاقك المجاني، اختره بعناية:
   مثال `bilalphilo` ← `bilalphilo.serv00.net`.
4. سؤال مكافحة الروبوت:
   > *What is the name of the hosting service whose free version is serv00.com?*

   الجواب: **hostUNO**
5. اقبل الشروط وأرسل. الموافقة يدوية: **من ساعات إلى 72 ساعة**.

عند الموافقة تصلك رسالة فيها:
- اسم الخادم: `panelX.serv00.com` (X رقم)
- اسم المستخدم وكلمة السر
- نطاقك المجاني

---

## 1. تجهيز الحساب عبر SSH

اتصل من PowerShell أو CMD:

```bash
ssh USERNAME@panelX.serv00.com
```

ثم فعّل تشغيل البرامج الخاصة (مرة واحدة):

```bash
devil binexec on
```

اخرج وأعد الاتصال (`exit` ثم `ssh` من جديد).

### تثبيت Node 24 (يدعم SQLite المدمجة بلا أي ترجمة)

```bash
mkdir -p ~/bin
ln -fs /usr/local/bin/node24 ~/bin/node
ln -fs /usr/local/bin/npm24 ~/bin/npm
echo 'export PATH=~/bin:$HOME/.npm-global/bin:$PATH' >> ~/.bash_profile
source ~/.bash_profile
node -v    # يجب أن يظهر v24.x
```

> يمكن استبدال `24` بـ `25` أو `26`. لا تستعمل 22 أو أقل.

---

## 2. إنشاء موقع من نوع Node.js

من لوحة **DevilWEB**:

1. `WWW websites` ← `Add website`
2. النطاق: `USERNAME.serv00.net`
3. النوع: **nodejs**
4. احفظ.

سيُنشأ المجلد:

```
~/domains/USERNAME.serv00.net/public_nodejs
```

---

## 3. رفع الملفات

استعمل **FileZilla** أو WinSCP:

- Host: `panelX.serv00.com`
- Port: `22` (SFTP)
- User / Password: بيانات الحساب

ارفع **محتويات** `dist-serv00/` (لا المجلد نفسه) إلى:

```
~/domains/USERNAME.serv00.net/public_nodejs
```

البنية النهائية يجب أن تكون:

```
public_nodejs/
  app.js
  package.json
  .env
  dist/
  frontend/
  public/
  data/
  uploads/
```

> ملاحظة: ارفع `.env` أيضاً (فهو مخفي في مدير الملفات، لكن SFTP يراه).

---

## 4. تثبيت الحزم

من SSH:

```bash
cd ~/domains/USERNAME.serv00.net/public_nodejs
npm install --omit=dev
```

- قد يظهر تحذير فشل `sharp` — **طبيعي ومتجاهَل**، والتطبيق يرسل الصور الأصلية لـ Gemini.
- إن ظهر خطأ في `npm install` بسبب `sharp`، نفّذ:
  ```bash
  npm install --omit=dev --omit=optional
  ```

---

## 5. التحقق من الإعدادات

افتح `.env` وتأكد من:

```bash
nano .env
```

```env
NODE_ENV=production
DATA_DIR=./data
UPLOAD_DIR=./uploads
FRONTEND_DIR=./frontend
TESSERACT_CACHE_DIR=./data/tesseract
GEMINI_API_KEY=...   # مفتاحك
JWT_SECRET=...       # سلسلة طويلة عشوائية
```

احفظ بـ `Ctrl+O` ثم `Enter` ثم `Ctrl+X`.

---

## 6. التشغيل

```bash
devil www restart USERNAME.serv00.net
```

ثم افتح:

**https://USERNAME.serv00.net**

أول زيارة قد تستغرق ثواني (تشغيل التطبيق).

### شهادة SSL

من لوحة التحكم: `WWW websites` ← `Details` ← `SSL` ← `Let's Encrypt` ← إصدار.
أو عبر SSH:

```bash
devil ssl www add USERNAME.serv00.net
```

---

## 7. التشخيص عند وجود مشكلة

| المشكلة | الحل |
|---|---|
| 502 / خطأ في التطبيق | `cat ~/domains/USERNAME.serv00.net/logs/error.log` |
| الصفحة بيضاء | تأكد أن `frontend/index.html` موجود |
| API لا يعمل | تأكد `FRONTEND_DIR` و`DATA_DIR` في `.env` |
| `node: command not found` | أعد الخطوة 1 ثم `source ~/.bash_profile` |
| التطبيق لا يبدأ | `cd public_nodejs && node app.js` لرؤية الخطأ مباشرة |

إعادة التشغيل بعد أي تعديل:

```bash
devil www restart USERNAME.serv00.net
```

---

## 8. قواعد مهمة لهذه الاستضافة

1. **ادخل لوحة التحكم أو SSH مرة كل 3 أشهر**، وإلا يُحذف الحساب تلقائياً (شروطهم).
2. الموقع ينام فقط بعد **24 ساعة** بلا زيارات، ويستيقظ وحده عند أول طلب.
3. المساحة 3 GB مشتركة: الصور تتراكم. احذف المقالات القديمة من لوحة التحكم،
   أو نفّذ أرشيفاً دورياً.
4. الذاكرة 512 MB: لا تشغّل عدة نسخ من التطبيق.
5. نسخة احتياطية محلية:

```bash
cp -r ~/domains/USERNAME.serv00.net/public_nodejs/data ~/backup-data-$(date +%F)
```

---

## 9. التحديث لاحقاً

على جهازك:

```bash
npm run build
npm run pack:serv00
```

ثم ارفع `dist/` و`frontend/` فقط (لا ترفع `data/` أو `uploads/` أو `.env`).
ثم:

```bash
devil www restart USERNAME.serv00.net
```

---

## 10. لماذا هذه الاستضافة؟

| المعيار | serv00 | Render Free | Railway Free |
|---|---|---|---|
| بطاقة بنكية | لا | لا | لا |
| قرص دائم | ✅ 3 GB | ❌ يُمحى | ⚠️ 0.5 GB |
| نوم | بعد 24 ساعة | بعد 15 دقيقة | بعد 5–10 دقائق |
| دومين مخصص | ✅ | ✅ | ❌ |
| Node.js | ✅ | ✅ | ✅ |
| SQL/DB | ✅ | ✅ | ✅ |
| مجاني دائم | ✅ | ✅ | ⚠️ تجربة |
