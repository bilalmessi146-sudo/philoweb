const API_URL = process.env.API_URL || 'http://localhost:4000/api';
const POLL_INTERVAL_MS = 2500;
const TIMEOUT_MS = 180_000;

const essay = `مقدمة: يطرح موضوع الحرية والمسؤولية إشكالية أساسية في الفلسفة الأخلاقية، إذ يتساءل: هل الإنسان حر في أفعاله، وهل يمكن تحميله مسؤولية ما يفعله؟

عرض الأطروحة: يرى سارتر أن الإنسان حر بالضرورة، لأنه لا يملك طبيعة مسبقة تحدد سلوكه، فهو يصنع نفسه عبر اختياراته. ولهذا فإن الحرية ليست مجرد قدرة على الفعل، بل هي التزام ومسؤولية تجاه الذات والآخرين.

المناقشة: غير أن هذا الموقف يواجه اعتراضاً، فالإنسان يعيش داخل ظروف اجتماعية واقتصادية ونفسية قد تحد من حريته. ويرى أصحاب الحتمية أن سلوك الإنسان نتيجة أسباب سابقة، فلا معنى لتحميله مسؤولية كاملة. لكن هذا الاعتراض لا يلغي المسؤولية تماماً، لأن الوعي بالقيود يجعل الإنسان قادراً على تجاوز بعضها.

التركيب: يمكن القول إن الحرية والمسؤولية مفهومان متلازمان، فلا حرية بلا مسؤولية، ولا مسؤولية بلا هامش من الحرية. وتظل المسؤولية الأخلاقية ممكنة بقدر ما يملك الفرد قدرة على التمييز والاختيار.

الخاتمة: هكذا يتبين أن الحرية ليست غياب القيود، بل قدرة الإنسان على اختيار القيم والالتزام بها أمام نفسه وأمام الآخرين.`;

function redact(text) {
  return String(text || '')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/(x-goog-api-key|api[_-]?key)\s*[:=]\s*\S+/gi, '$1=[REDACTED]');
}

function readCookie(response) {
  const cookies = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie')].filter(Boolean);
  for (const cookie of cookies) {
    const match = /(?:^|,\s*)(token=[^;]+)/.exec(cookie);
    if (match) return match[1];
  }
  return null;
}

async function request(path, options = {}, cookie) {
  const headers = { ...(options.headers || {}) };
  if (cookie) headers.Cookie = cookie;
  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { response, body };
}

async function main() {
  console.log(`API: ${API_URL}`);
  console.log('إنشاء مقال اختبار اصطناعي...');

  const created = await request('/assignments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'اختبار آلي: الحرية والمسؤولية',
      assignmentType: 'open_question',
      assignmentQuestion: 'هل يمكن الجمع بين الحرية والمسؤولية في الفعل الأخلاقي؟',
      studentAnswerText: essay,
      academicStream: 'Humanities',
    }),
  });

  if (!created.response.ok) {
    throw new Error(`فشل إنشاء المقال (${created.response.status}): ${redact(JSON.stringify(created.body))}`);
  }

  const assignmentId = created.body?.assignment?.id;
  if (!assignmentId) {
    throw new Error(`استجابة غير متوقعة عند إنشاء المقال: ${redact(JSON.stringify(created.body))}`);
  }

  const cookie = readCookie(created.response);
  if (!cookie) {
    throw new Error('لم يعد الخادم ملف تعريف الجلسة (cookie) اللازم لمتابعة التصحيح.');
  }

  console.log(`ASSIGNMENT_ID=${assignmentId}`);
  console.log('بانتظار نتيجة Gemini الحقيقية...');

  const startedAt = Date.now();
  let lastStatus = '';
  while (Date.now() - startedAt < TIMEOUT_MS) {
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    const result = await request(`/assignments/${assignmentId}`, {}, cookie);
    if (!result.response.ok) {
      throw new Error(`فشل جلب حالة المقال (${result.response.status}): ${redact(JSON.stringify(result.body))}`);
    }

    const assignment = result.body?.assignment;
    const status = assignment?.status;
    if (status !== lastStatus) {
      console.log(`STATUS=${status}`);
      lastStatus = status;
    }

    if (status === 'failed') {
      throw new Error(`فشل التصحيح: ${redact(assignment?.processingError || 'بدون رسالة خطأ')}`);
    }

    if (status === 'completed') {
      const correction = assignment?.correction;
      if (!correction) {
        throw new Error('اكتملت الحالة دون إرجاع نتيجة تصحيح.');
      }

      const evidence = Array.isArray(correction.scoreEvidence) ? correction.scoreEvidence : [];
      console.log('');
      console.log('=== نتيجة التصحيح الحقيقية ===');
      console.log(`overallGrade=${correction.overallGrade}/20`);
      console.log(`scores=الفهم ${correction.understandingScore}/4، التحليل ${correction.analysisScore}/5، المناقشة ${correction.discussionScore}/5، التركيب ${correction.synthesisScore}/3، الشكلي ${correction.formalScore}/3`);
      console.log(`aiModelUsed=${correction.aiModelUsed || 'غير محدد'}`);
      console.log(`processingTimeMs=${correction.processingTimeMs ?? 'غير محدد'}`);
      console.log(`scoreEvidence=${evidence.length}`);
      console.log(`sentenceCorrections=${Array.isArray(correction.sentenceCorrections) ? correction.sentenceCorrections.length : 0}`);
      console.log(`generalAssessment=${redact(correction.generalAssessment || '').slice(0, 400)}`);

      if (evidence.length !== 5) {
        throw new Error(`النتيجة لا تحتوي على خمسة أدلة (وجد ${evidence.length}).`);
      }
      if (!correction.aiModelUsed) {
        throw new Error('النتيجة لا تحدد نموذج Gemini المستخدم.');
      }

      console.log('');
      console.log('SMOKE_TEST=PASS');
      return;
    }
  }

  throw new Error(`انتهت المهلة (${TIMEOUT_MS / 1000} ثانية) دون اكتمال التصحيح. آخر حالة: ${lastStatus || 'غير معروفة'}`);
}

main().catch((error) => {
  console.error(`SMOKE_TEST=FAIL: ${redact(error instanceof Error ? error.message : error)}`);
  process.exitCode = 1;
});
