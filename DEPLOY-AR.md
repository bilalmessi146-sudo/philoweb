# نشر Bilal Philo مجاناً وبشكل احترافي

هذا الدليل ينشر الموقع على خادم حقيقي يعمل **24 ساعة طوال السنة، مجاناً**،
مع HTTPS تلقائي، وقاعدة بيانات وملفات التلاميذ محفوظة بشكل دائم.

---

## لماذا Oracle Cloud Always Free؟

| الخيار | مجاني؟ | البيانات تبقى؟ | يناسب المشروع؟ |
|---|---|---|---|
| **Oracle Cloud Always Free** | نعم، دائماً | نعم | ✅ الأفضل |
| Render Free | نعم | ❌ تُمسح عند كل إعادة تشغيل | ❌ |
| Koyeb / Fly.io | محدود | ❌ قرص مؤقت | ❌ |
| Vercel / Netlify | نعم | — | ❌ لا يشغّل الخادم |
| Cloudflare Workers | نعم | نعم | ❌ يحتاج إعادة كتابة الخادم |

**Oracle Always Free** يعطيك خادماً كاملاً مجاناً:

- 4 معالجات Ampere و24 GB ذاكرة (أقوى من many VPS مدفوعة).
- 200 GB قرص.
- 10 TB نقل بيانات شهرياً.
- يعمل باستمرار ولا ينام.

الشرط الوحيد: بطاقة بنكية **للتحقق من الهوية فقط** (تُخصم مبالغ رمزية ثم تُرجع).
إن كانت بطاقتك لا تدعم الدفع الدولي، فعّل ذلك من البنك أو جرّب بطاقة أخرى.

---

## ما تحتاجه

1. حساب Oracle Cloud (مجاني).
2. بطاقة بنكية للتحقق.
3. برنامج SSH (مثبت افتراضياً على Windows 10/11).
4. مفتاح Gemini API الحالي (من ملف `.env` المحلي — لا تشاركه مع أحد).

---

## الخطوة 1 — إنشاء الحساب

1. افتح <https://signup.cloud.oracle.com>
2. أدخل بريدك وبلدك (Morocco).
3. اختر **Home Region** قريبة من المغرب:
   - Germany Central (Frankfurt) — موصى بها
   - France Central (Paris)
   - Spain Central (Madrid)
   > لا يمكن تغيير المنطقة لاحقاً، اختر بعناية.
4. أكمل التحقق بالبطاقة.
5. انتظر رسالة التفعيل (من دقائق إلى ساعة).

---

## الخطوة 2 — إنشاء الخادم

من لوحة Oracle:

1. **Menu → Compute → Instances → Create instance**
2. الاسم: `philo-server`
3. **Image:** Canonical Ubuntu 24.04 (aarch64)
4. **Shape:** Ampere → `VM.Standard.A1.Flex`
   - OCPUs: **4**
   - Memory: **24 GB**
   > إن ظهرت رسالة "out of capacity"، جرّب Availability Domain آخر أو 2 OCPU / 12 GB، أو أعد المحاولة بعد ساعات.
5. **Networking:** اختر VCN الافتراضي، Subnet عام، وفعّل **Assign a public IPv4 address**.
6. **SSH keys:** اختر *Generate a key pair* ونزّل المفتاح الخاص (`ssh-key-....key`).
7. **Boot volume:** 100 GB (ضمن الحد المجاني 200 GB).
8. اضغط **Create**.

بعد دقيقة سيظهر **Public IP address** — احفظه.

---

## الخطوة 3 — فتح المنافذ 80 و443

### أ) في Oracle

**Networking → Virtual Cloud Networks → اضغط VCN → Security Lists → Default Security List → Add Ingress Rules**

أضف قاعدتين:

| Source CIDR | IP Protocol | Destination Port Range |
|---|---|---|
| `0.0.0.0/0` | TCP | `80` |
| `0.0.0.0/0` | TCP | `443` |

(المنفذ 22 مفتوح افتراضياً).

### ب) داخل Ubuntu

Oracle تضيف قواعد iptables تمنع الويب. سكربت الإعداد أدناه يضيفها تلقائياً.
أو نفّذ يدوياً:

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

---

## الخطوة 4 — الاتصال بالخادم

من PowerShell على Windows:

```powershell
ssh -i "C:\Users\bilal\Downloads\ssh-key-2026-xx-xx.key" ubuntu@PUBLIC_IP
```

إذا ظهر خطأ `UNPROTECTED PRIVATE KEY FILE`:

```powershell
icacls "C:\Users\bilal\Downloads\ssh-key-2026-xx-xx.key" /inheritance:r
icacls "C:\Users\bilal\Downloads\ssh-key-2026-xx-xx.key" /grant:r "$($env:USERNAME):(R)"
```

---

## الخطوة 5 — تثبيت Docker

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
exit
```

ثم اتصل من جديد، وتأكد:

```bash
docker --version
docker compose version
```

---

## الخطوة 6 — رفع المشروع

### من جهازك (PowerShell)

```powershell
cd "C:\Users\bilal\Documents\philo web 2 alpha"
tar -czf philo-corrector.tgz `
  --exclude="philo-corrector/node_modules" `
  --exclude="philo-corrector/packages/frontend/dist" `
  --exclude="philo-corrector/packages/backend/dist" `
  --exclude="philo-corrector/packages/backend/data" `
  --exclude="philo-corrector/packages/backend/uploads" `
  --exclude="philo-corrector/.env" `
  philo-corrector

scp philo-corrector.tgz ubuntu@PUBLIC_IP:~/
```

> `.env` لا يُرفع أبداً. ستنشئ نسخة إنتاجية جديدة على الخادم.

### على الخادم

```bash
tar -xzf philo-corrector.tgz
cd philo-corrector
```

---

## الخطوة 7 — دومين مجاني (DuckDNS)

1. افتح <https://www.duckdns.org> وسجّل الدخول بـ GitHub أو Google.
2. أنشئ نطاقاً مثل: `bilalphilo`
3. في خانة **current ip** ضع **Public IP** الخاص بخادمك، ثم **update ip**.
4. تحقق من جهازك:

```powershell
nslookup bilalphilo.duckdns.org
```

يجب أن يظهر IP الخادم. انتظر 1–5 دقائق إن لم يظهر فوراً.

> يمكنك لاحقاً استخدام دومين خاص (`.com` / `.ma`) بتغيير `DOMAIN` فقط.

---

## الخطوة 8 — إعداد الأسرار

على الخادم:

```bash
cp .env.production.example .env
openssl rand -hex 32
```

انسخ الناتج وضعه في `JWT_SECRET`، ثم:

```bash
nano .env
```

املأ القيم:

```env
DOMAIN=bilalphilo.duckdns.org
FRONTEND_URL=https://bilalphilo.duckdns.org
JWT_SECRET=الناتج_من_الأمر_السابق
GEMINI_API_KEY=مفتاحك_الحالي
GEMINI_MODEL=gemini-4-hydrogen
GEMINI_FALLBACK_MODELS=gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-flash-lite-latest
OCR_LANGUAGES=ara+fra
```

للحفظ في nano: `Ctrl+O` ثم `Enter`، ثم `Ctrl+X`.

---

## الخطوة 9 — التشغيل

```bash
docker compose up -d --build
```

أول بناء يستغرق 5–15 دقيقة. تابع السجل:

```bash
docker compose logs -f caddy
```

انتظر حتى ترى `certificate obtained successfully`.

---

## الخطوة 10 — التحقق

افتح في المتصفح:

```text
https://bilalphilo.duckdns.org
```

ثم تحقق:

```bash
curl https://bilalphilo.duckdns.org/api/health
# {"status":"ok", ...}

docker compose ps
```

يجب أن تكون الخدمتان `running (healthy)`.

---

## التحديثات المستقبلية

بعد أي تعديل على المشروع، من جهازك:

```powershell
cd "C:\Users\bilal\Documents\philo web 2 alpha"
tar -czf philo-corrector.tgz --exclude="philo-corrector/node_modules" --exclude="philo-corrector/packages/frontend/dist" --exclude="philo-corrector/packages/backend/dist" --exclude="philo-corrector/packages/backend/data" --exclude="philo-corrector/packages/backend/uploads" --exclude="philo-corrector/.env" --exclude="philo-corrector/backups" philo-corrector
scp philo-corrector.tgz ubuntu@PUBLIC_IP:~/
```

على الخادم:

```bash
cd ~/philo-corrector
tar -xzf ~/philo-corrector.tgz --strip-components=0 -C ~
docker compose up -d --build
```

> بيانات التلاميذ في volumes منفصلة، لذلك لا تُفقد عند التحديث.

---

## النسخ الاحتياطي

### نسخة يدوية

```bash
cd ~/philo-corrector
chmod +x scripts/backup.sh
./scripts/backup.sh
```

تُحفظ النسخ في `~/philo-corrector/backups/`.

### نسخة يومية تلقائية (3 صباحاً)

```bash
crontab -e
```

أضف:

```cron
0 3 * * * cd /home/ubuntu/philo-corrector && ./scripts/backup.sh >> /home/ubuntu/philo-backup.log 2>&1
```

### تنزيل النسخ إلى حاسوبك

```powershell
scp ubuntu@PUBLIC_IP:~/philo-corrector/backups/*.tar.gz .
```

### الاستعادة

```bash
cd ~/philo-corrector
docker compose down

docker run --rm -v philo_data:/target -v "$PWD/backups":/backup alpine \
  sh -c "rm -rf /target/* && tar xzf /backup/data-XXXX.tar.gz -C /target"

docker run --rm -v philo_uploads:/target -v "$PWD/backups":/backup alpine \
  sh -c "rm -rf /target/* && tar xzf /backup/uploads-XXXX.tar.gz -C /target"

docker compose up -d
```

استبدل `XXXX` بتاريخ النسخة.

---

## إبقاء الخادم نشطاً

Oracle قد تستعيد الخوادم المجانية التي تبقى خاملة تماماً لعدة أيام.
أنشئ مراقباً مجانياً:

1. <https://uptimerobot.com> → Add New Monitor
2. Type: **HTTPS**
3. URL: `https://bilalphilo.duckdns.org/api/health`
4. Interval: **5 minutes**

هذا يبقي الموقع مستيقظاً وينبهك إن توقف.

---

## بديل: Google Cloud Free (e2-micro)

إن لم تنجح بطاقتك مع Oracle:

- Google Cloud Free Tier يعطي `e2-micro` مجاناً دائماً (منطقة أمريكية).
- 1 GB RAM فقط → أضف Swap:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

- افتح 80/443 من **VPC network → Firewall**.
- بقية الخطوات (Docker، `.env`، `docker compose up`) هي نفسها.

**بديل ثالث:** إن كنت طالباً، **GitHub Student Pack** يمنحك رصيد
DigitalOcean ($200) يكفي سنة أو أكثر.

---

## ملاحظات مهمة

- **لا ترفع `.env` إلى GitHub أو أي مكان عام.**
- إذا ظهر مفتاح Gemini سابقاً في محادثة أو لقطة شاشة، **دوّره** من Google AI Studio.
- الاستضافة مجانية، لكن Gemini له حصة مجانية محدودة. إذا صار الموقع مشهوراً
  فقد تحتاج تفعيل الفوترة أو وضع حد يومي للتصحيحات.
- خذ نسخة احتياطية قبل أي تحديث كبير.
- راقب المساحة: `df -h` و`docker system df`.
- لتنظيف الصور القديمة: `docker image prune -f`.

---

## الملفات التي أُضيفت

| الملف | الوظيفة |
|---|---|
| `Dockerfile` | بناء الواجهة والخادم في صورة واحدة |
| `docker-compose.yml` | تشغيل التطبيق + Caddy + volumes |
| `Caddyfile` | HTTPS تلقائي |
| `.env.production.example` | قالب الأسرار |
| `scripts/server-setup.sh` | تجهيز الخادم (Docker + iptables) |
| `scripts/backup.sh` | نسخ احتياطي لقاعدة البيانات والصور |
| `.dockerignore` | تقليل حجم البناء |

بعد النشر، الخادم يخدم الواجهة والـAPI من نفس النطاق، لذلك لا توجد مشاكل
CORS ولا كوكيز ولا روابط مكسورة.
