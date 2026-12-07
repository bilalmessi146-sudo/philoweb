# ==============================================================
#  Bilal Philo — تحديث الموقع بضغطة واحدة
#
#  ماذا يفعل هذا السكربت؟
#    1) يحفظ كل تغييرات الكود (Commit)
#    2) يرسلها إلى GitHub (Push)
#    3) Cloudflare يبني وينشر الموقع تلقائياً (1-3 دقائق)
#
#  الاستخدام:
#    update-site.cmd                     <= بالنقر المزدوج
#    .\update-site.ps1                   <= من PowerShell
#    .\update-site.ps1 -Message "نص"     <= برسالة مخصّصة
#    .\update-site.ps1 -Check            <= معاينة فقط بدون أي تعديل
#    .\update-site.ps1 -NoPush           <= حفظ محلي فقط بدون إرسال
#
#  ملاحظات أمان:
#    - لا يستعمل أبداً --force ولا reset --hard ولا يحذف أي ملف.
#    - لا يرفع ملف .env (محمي في .gitignore) ولا أي سرّ.
# ==============================================================

[CmdletBinding()]
param(
    [string]$Message = "",
    [switch]$NoPush,
    [switch]$Check
)

# نصوص عربية واضحة في نافذة الطرفية
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

$ErrorActionPreference = 'Continue'

$siteUrl = 'https://philoweb.bilalmessi146.workers.dev'
$dashUrl = 'https://dash.cloudflare.com'

function Write-Head($text) { Write-Host $text -ForegroundColor DarkCyan }
function Write-Step($text) { Write-Host "`n>> $text" -ForegroundColor Cyan }
function Write-Ok($text)   { Write-Host "   $text" -ForegroundColor Green }
function Write-Info($text) { Write-Host "   $text" -ForegroundColor Gray }
function Write-Warn($text) { Write-Host "   $text" -ForegroundColor Yellow }
function Write-Bad($text)  { Write-Host "   $text" -ForegroundColor Red }

function Stop-WithError($text) {
    Write-Bad $text
    Write-Host ""
    Write-Bad "توقّف التحديث. الموقع الحالي لم يتغيّر وهو يعمل كما هو."
    exit 1
}

Write-Host ""
Write-Head "=============================================================="
Write-Head "   Bilal Philo  |  تحديث الموقع"
Write-Head "=============================================================="

# ---------- 1) إيجاد مجلد المشروع ----------
$repo = $PSScriptRoot
if (-not $repo) { $repo = (Get-Location).Path }
if (-not (Test-Path (Join-Path $repo '.git'))) {
    $dir = Get-Item $repo
    while ($dir -and -not (Test-Path (Join-Path $dir.FullName '.git'))) {
        $dir = $dir.Parent
    }
    if (-not $dir) { Stop-WithError "لم أجد مجلد المشروع (.git). شغّل السكربت من داخل مجلد philo-corrector." }
    $repo = $dir.FullName
}

# ---------- 2) إيجاد git (حتى لو غير مثبّت في PATH) ----------
$git = $null
$cmd = Get-Command git.exe -ErrorAction SilentlyContinue
if ($cmd) { $git = $cmd.Source }

if (-not $git) {
    $desktopRoot = Join-Path $env:LOCALAPPDATA 'GitHubDesktop'
    if (Test-Path $desktopRoot) {
        $candidates = Get-ChildItem $desktopRoot -Directory -Filter 'app-*' -ErrorAction SilentlyContinue |
            Sort-Object Name -Descending
        foreach ($c in $candidates) {
            $p = Join-Path $c.FullName 'resources\app\git\cmd\git.exe'
            if (Test-Path $p) { $git = $p; break }
        }
    }
}

if (-not $git) {
    foreach ($p in @(
            (Join-Path $env:ProgramFiles 'Git\cmd\git.exe'),
            (Join-Path ${env:ProgramFiles(x86)} 'Git\cmd\git.exe')
        )) {
        if ($p -and (Test-Path $p)) { $git = $p; break }
    }
}

if (-not $git) {
    Stop-WithError "لم أجد git. ثبّت GitHub Desktop أو Git ثم أعد المحاولة."
}

Write-Step "[1/5] التحقق من المستودع"
Write-Info "المجلد: $repo"

# دالة تنفيذ أوامر git
function Invoke-Git {
    param([Parameter(ValueFromRemainingArguments = $true)][string[]]$GitArgs)
    $output = & $script:git -C $script:repo @GitArgs 2>&1
    $code = $LASTEXITCODE
    $lines = @($output | ForEach-Object { "$_" })
    return [pscustomobject]@{ Code = $code; Lines = $lines }
}

$isRepo = Invoke-Git rev-parse --is-inside-work-tree
if ($isRepo.Code -ne 0) { Stop-WithError "هذا المجلد ليس مستودع Git صالحاً." }

$branchResult = Invoke-Git rev-parse --abbrev-ref HEAD
$branch = ($branchResult.Lines | Select-Object -First 1)
if ($branch -ne 'main') {
    Stop-WithError "أنت على الفرع '$branch' وليس 'main'. افتح GitHub Desktop وبدّل إلى main ثم أعد المحاولة."
}

$lockFile = Join-Path $repo '.git\index.lock'
if (Test-Path $lockFile) {
    Stop-WithError "يوجد قفل مؤقت (.git\index.lock) — غالباً GitHub Desktop يقوم بعملية الآن. أغلق العمليات وانتظر 10 ثوانٍ ثم أعد المحاولة."
}

Write-Ok "المستودع سليم والفرع main ✓"

# ---------- 3) عرض الحالة ----------
$status = Invoke-Git status --porcelain
$changed = @($status.Lines | Where-Object { $_ -and $_.Trim() })

Write-Step "[2/5] التغييرات الموجودة"
if ($changed.Count -eq 0) {
    Write-Info "لا توجد تغييرات جديدة في ملفات الكود."
} else {
    Write-Info "عدد الملفات المتغيّرة: $($changed.Count)"
    $changed | Select-Object -First 12 | ForEach-Object { Write-Info "  $_" }
    if ($changed.Count -gt 12) { Write-Info "  ... و $($changed.Count - 12) ملفات أخرى" }
}

if ($Check) {
    Write-Host ""
    Write-Ok "هذه معاينة فقط (-Check): لم يتم حفظ أو إرسال أي شيء."
    exit 0
}

# ---------- 4) الحفظ (Commit) ----------
Write-Step "[3/5] حفظ التغييرات (Commit)"

if ($changed.Count -gt 0) {
    $addResult = Invoke-Git add -A
    if ($addResult.Code -ne 0) {
        Stop-WithError "تعذّر تجهيز الملفات. التفاصيل: $($addResult.Lines -join ' | ')"
    }

    if ([string]::IsNullOrWhiteSpace($Message)) {
        $Message = "update site " + (Get-Date -Format 'yyyy-MM-dd HH:mm')
    }

    # حماية إضافية: لا يُسمح أبداً بإضافة .env أو .dev.vars
    $stagedList = @((Invoke-Git diff --cached --name-only).Lines | Where-Object { $_ })
    $secretFiles = @($stagedList | Where-Object { $_ -match '(^|/)\.env($|\.)|(^|/)\.dev\.vars' })
    if ($secretFiles.Count -gt 0) {
        Invoke-Git reset --quiet | Out-Null
        Stop-WithError ("تم إيقاف العملية لحمايتك: محاولة رفع ملف أسرار: " + ($secretFiles -join ', '))
    }

    if ($stagedList.Count -eq 0) {
        Write-Info "لا يوجد ما يُحفظ."
    } else {
        $commitResult = Invoke-Git commit -m $Message
        if ($commitResult.Code -ne 0) {
            Stop-WithError ("تعذّر الحفظ. التفاصيل: " + ($commitResult.Lines -join ' | '))
        }
        Write-Ok "تم حفظ $($stagedList.Count) ملف: $Message"
    }
} else {
    Write-Info "لا يوجد ما يُحفظ — سأتحقق فقط من وجود كوميتات سابقة لم تُرسل."
}

# ---------- 5) المزامنة مع GitHub ----------
Write-Step "[4/5] المزامنة مع GitHub"

$fetchResult = Invoke-Git fetch --quiet origin main
if ($fetchResult.Code -ne 0) {
    Stop-WithError "تعذّر الاتصال بـ GitHub. تحقّق من الإنترنت ثم أعد المحاولة."
}

$countsResult = Invoke-Git rev-list --left-right --count 'origin/main...HEAD'
$counts = @(($countsResult.Lines | Select-Object -First 1) -split '\s+')
$behind = 0
$ahead = 0
if ($counts.Count -ge 2) {
    [int]::TryParse($counts[0], [ref]$behind) | Out-Null
    [int]::TryParse($counts[1], [ref]$ahead) | Out-Null
}

if ($behind -gt 0) {
    Write-Info "يوجد $behind تحديث على GitHub غير موجود عندك — سأدمجه أولاً."
    $pullResult = Invoke-Git pull --rebase --autostash origin main
    if ($pullResult.Code -ne 0) {
        Invoke-Git rebase --abort | Out-Null
        Stop-WithError "حدث تعارض عند الدمج. لم يتغيّر الموقع. افتح GitHub Desktop واضغط Pull ثم أخبرني."
    }
    Write-Ok "تم الدمج بنجاح."
    $countsResult = Invoke-Git rev-list --left-right --count 'origin/main...HEAD'
    $counts = @(($countsResult.Lines | Select-Object -First 1) -split '\s+')
    if ($counts.Count -ge 2) {
        [int]::TryParse($counts[0], [ref]$behind) | Out-Null
        [int]::TryParse($counts[1], [ref]$ahead) | Out-Null
    }
}

if ($NoPush) {
    Write-Host ""
    Write-Ok "تم الحفظ محلياً فقط (-NoPush). لم يُرسل شيء إلى GitHub."
    exit 0
}

if ($ahead -eq 0) {
    Write-Host ""
    Write-Ok "لا توجد تغييرات جديدة — الموقع محدّث بالفعل ✓"
    Write-Info "الموقع: $siteUrl"
    exit 0
}

Write-Info "سيتم إرسال $ahead كوميت إلى GitHub..."
$pushResult = Invoke-Git push origin main
if ($pushResult.Code -ne 0) {
    Write-Bad "فشل الإرسال إلى GitHub."
    $pushResult.Lines | Select-Object -Last 6 | ForEach-Object { Write-Bad "  $_" }
    Write-Host ""
    Write-Warn "الحل: تأكد من الإنترنت ثم أعد تشغيل الاختصار. إن استمر الفشل افتح GitHub Desktop واضغط Push origin مرة واحدة."
    exit 1
}

# ---------- 6) النهاية ----------
Write-Step "[5/5] تم بنجاح ✓"
Write-Host ""
Write-Ok "الكود وصل إلى GitHub."
Write-Ok "Cloudflare سيبدأ البناء والنشر تلقائياً خلال دقيقة تقريباً."
Write-Host ""
Write-Info "انتظر 1-3 دقائق، ثم افتح الموقع واضغط F5:"
Write-Info "  $siteUrl"
Write-Info "لمتابعة حالة البناء: $dashUrl  (Workers & Pages > philoweb > Deployments)"
Write-Host ""
Write-Info "ملاحظة: بيانات الطلبة والمقالات ومفتاح Gemini لا تتغيّر أبداً بهذا التحديث."
Write-Host ""
exit 0
