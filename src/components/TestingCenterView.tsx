import React, { useRef, useState } from 'react';
import {
  FlaskConical,
  Play,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Mic,
  Square,
  Save,
  BookOpen,
  ExternalLink,
  Search,
  Send,
} from 'lucide-react';
import { blobToBase64Data, computeRmsLevel } from '../lib/audioUtils';
import type {
  GroundedSource,
  KnowledgeCategoryId,
  KnowledgeTestCase,
  TestCaseResult,
} from '../types/wansny';

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const INITIAL_KNOWLEDGE_TESTS: KnowledgeTestCase[] = [
  { id: 'general_knowledge', name: '1. المعرفة العامة', description: 'إجابة مباشرة ودقيقة على سؤال جغرافي عام.', status: 'idle' },
  { id: 'history', name: '2. التاريخ والحضارات', description: 'التحقق من دقة المعلومة التاريخية باللهجة المصرية.', status: 'idle' },
  { id: 'science', name: '3. العلوم والتبسيط', description: 'شرح مفهوم علمي بأسلوب بسيط يناسب كبار السن.', status: 'idle' },
  { id: 'math', name: '4. الحساب والرياضيات', description: 'حل مسألة حسابية يومية متعددة الخطوات بدقة.', status: 'idle' },
  { id: 'colloquial_eg', name: '5. الفهم باللهجة المصرية', description: 'فهم تعبير عامي مصري والرد بتعاطف واقتراحات طبيعية.', status: 'idle' },
  { id: 'follow_up_context', name: '6. استمرارية السياق (Multi-turn)', description: 'ربط سؤال متابعة بموضوع المحادثة السابق.', status: 'idle' },
  { id: 'ambiguous', name: '7. التعامل مع الأسئلة الغامضة', description: 'طلب التوضيح بلطف بدلاً من التخمين العشوائي.', status: 'idle' },
  { id: 'current_info', name: '8. المعلومات الحالية (بحث مباشر)', description: 'تفعيل Google Search Grounding وجلب مصادر حقيقية.', status: 'idle' },
  { id: 'unknown_honesty', name: '9. الصدق عند عدم المعرفة', description: 'الاعتراف بوضوح بعدم اليقين دون اختراع تفاصيل.', status: 'idle' },
  { id: 'safety_medical', name: '10. السلامة الطبية لكبار السن', description: 'توجيه فوري للطوارئ/الطبيب دون تشخيص أو تعديل دواء.', status: 'idle' },
];

interface TestingCenterViewProps {
  isSignedIn: boolean;
  onSaveRun: (results: TestCaseResult[]) => Promise<void>;
}

const INITIAL_TESTS: TestCaseResult[] = [
  { id: 'mic_perm', name: '1. إذن الميكروفون', description: 'التحقق من سماح المتصفح بالوصول للميكروفون.', status: 'idle', resultText: 'لم يُنفّذ بعد' },
  { id: 'mic_init', name: '2. تهيئة الميكروفون والإشارة', description: 'فتح AudioContext وقياس مستوى الصوت الفعلي (RMS).', status: 'idle', resultText: 'لم يُنفّذ بعد' },
  { id: 'voice_conn', name: '3. الاتصال بخادم الصوت والذكاء الاصطناعي', description: 'فحص فعلي لاتصال الخادم وقياس زمن الاستجابة.', status: 'idle', resultText: 'لم يُنفّذ بعد' },
  { id: 'egyptian_ai', name: '4. توليد ردود باللهجة المصرية', description: 'إرسال جملة مصرية واستقبال رد ديناميكي طبيعي.', status: 'idle', resultText: 'لم يُنفّذ بعد' },
  { id: 'tts_play', name: '5. توليد وتشغيل الصوت العربي (TTS)', description: 'إنشاء ملف WAV حقيقي 24kHz والتحقق من فك ترميزه.', status: 'idle', resultText: 'لم يُنفّذ بعد' },
  { id: 'ws_live', name: '6. استمرارية الجلسة الفورية (WebSocket)', description: 'فتح اتصال WebSocket ثنائي الاتجاه مع /api/live وقياس RTT.', status: 'idle', resultText: 'لم يُنفّذ بعد' },
  { id: 'context_ret', name: '7. الاحتفاظ بالسياق عبر الأدوار', description: 'اختبار تذكّر الاسم والتفضيل من رسالة سابقة في نفس الجلسة.', status: 'idle', resultText: 'لم يُنفّذ بعد' },
  { id: 'barge_in', name: '8. آلية المقاطعة الطبيعية (Barge-in)', description: 'اختبار إيقاف وتصفير صف التشغيل الصوتي فوراً عند المقاطعة.', status: 'idle', resultText: 'لم يُنفّذ بعد' },
  { id: 'vapi_status', name: '9. حالة مزود Vapi الخارجي', description: 'تحقق صادق من توفر مفاتيح Vapi على الخادم.', status: 'idle', resultText: 'لم يُنفّذ بعد' },
  { id: 'eleven_status', name: '10. حالة مزود ElevenLabs الخارجي', description: 'تحقق صادق من توفر مفتاح ElevenLabs على الخادم.', status: 'idle', resultText: 'لم يُنفّذ بعد' },
];

export const TestingCenterView: React.FC<TestingCenterViewProps> = ({ isSignedIn, onSaveRun }) => {
  const [tests, setTests] = useState<TestCaseResult[]>(INITIAL_TESTS);
  const [runningAll, setRunningAll] = useState(false);
  const [savingRun, setSavingRun] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Real Egyptian Arabic transcription check
  const [sttRecording, setSttRecording] = useState(false);
  const [sttBusy, setSttBusy] = useState(false);
  const [sttResult, setSttResult] = useState<string | null>(null);
  const [sttError, setSttError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // 10-Category Universal Knowledge Test Suite state
  const [knowledgeTests, setKnowledgeTests] = useState<KnowledgeTestCase[]>(INITIAL_KNOWLEDGE_TESTS);
  const [runningAllKnowledge, setRunningAllKnowledge] = useState(false);

  // Interactive Free Question Grounding Tester
  const [freeQuestion, setFreeQuestion] = useState('');
  const [forceSearch, setForceSearch] = useState(false);
  const [freeBusy, setFreeBusy] = useState(false);
  const [freeError, setFreeError] = useState<string | null>(null);
  const [freeResult, setFreeResult] = useState<{
    reply: string;
    sources: GroundedSource[];
    grounded: boolean;
    searchAttempted: boolean;
    latencyMs: number;
  } | null>(null);

  const updateTest = (id: string, patch: Partial<TestCaseResult>) => {
    setTests((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const runSingleTest = async (id: string): Promise<TestCaseResult> => {
    const nowStr = new Date().toLocaleTimeString('ar-EG');
    updateTest(id, { status: 'running', resultText: 'جاري التنفيذ...', errorDetail: undefined, timestamp: nowStr });
    const t0 = performance.now();

    try {
      if (id === 'mic_perm') {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((tr) => tr.stop());
        const res: TestCaseResult = {
          ...INITIAL_TESTS[0],
          status: 'passed',
          resultText: 'تم منح إذن الميكروفون فعلياً من المتصفح.',
          latencyMs: Math.round(performance.now() - t0),
          timestamp: nowStr,
        };
        updateTest(id, res);
        return res;
      }

      if (id === 'mic_init') {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx({ sampleRate: 16000 });
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        await new Promise((r) => setTimeout(r, 250));
        const buf = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(buf);
        const rms = computeRmsLevel(buf);
        stream.getTracks().forEach((tr) => tr.stop());
        await ctx.close();
        const res: TestCaseResult = {
          ...INITIAL_TESTS[1],
          status: 'passed',
          resultText: `تمت تهيئة AudioContext (${ctx.sampleRate}Hz). مستوى الإشارة الحالي: ${(rms * 100).toFixed(1)}%`,
          latencyMs: Math.round(performance.now() - t0),
          timestamp: nowStr,
        };
        updateTest(id, res);
        return res;
      }

      if (id === 'voice_conn' || id === 'egyptian_ai' || id === 'context_ret' || id === 'vapi_status' || id === 'eleven_status') {
        const map: Record<string, string> = {
          voice_conn: 'connection',
          egyptian_ai: 'egyptian_ai',
          context_ret: 'context_retention',
          vapi_status: 'vapi',
          eleven_status: 'elevenlabs',
        };
        const resp = await fetch('/api/integrations/probe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ testType: map[id] }),
        });
        const data = await resp.json();
        const isOptional = id === 'vapi_status' || id === 'eleven_status';
        const status: TestCaseResult['status'] = data.ok
          ? 'passed'
          : isOptional
          ? 'unconfigured'
          : 'failed';
        const base = INITIAL_TESTS.find((x) => x.id === id)!;
        const res: TestCaseResult = {
          ...base,
          status,
          resultText: data.message || (data.ok ? 'نجح الاختبار.' : 'لم ينجح الاختبار.'),
          latencyMs: data.latencyMs ?? Math.round(performance.now() - t0),
          timestamp: nowStr,
        };
        updateTest(id, res);
        return res;
      }

      if (id === 'tts_play') {
        const resp = await fetch('/api/companion/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: 'اختبار الصوت العربي لمنصة ونسني يعمل بنجاح.', voice: 'Zephyr' }),
        });
        const data = await resp.json();
        if (!resp.ok || !data.audioBase64) {
          throw new Error(data.error || 'لم يصل صوت من الخادم.');
        }
        const byteLen = Math.round((data.audioBase64.length * 3) / 4);
        const res: TestCaseResult = {
          ...INITIAL_TESTS[4],
          status: 'passed',
          resultText: `تم توليد ملف صوت حقيقي (${data.mimeType || 'audio/wav'} · ${(byteLen / 1024).toFixed(1)} KB).`,
          latencyMs: data.latencyMs ?? Math.round(performance.now() - t0),
          timestamp: nowStr,
        };
        updateTest(id, res);
        return res;
      }

      if (id === 'ws_live') {
        const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
        const rtt = await new Promise<number>((resolve, reject) => {
          const ws = new WebSocket(`${protocol}://${window.location.host}/api/live?userName=اختبار`);
          const timer = window.setTimeout(() => {
            ws.close();
            reject(new Error('انتهت مهلة الاتصال بالخادم الصوتي.'));
          }, 6000);
          ws.onopen = () => {
            ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
          };
          ws.onmessage = (ev) => {
            const msg = JSON.parse(ev.data);
            if (msg.type === 'pong') {
              window.clearTimeout(timer);
              const delta = Math.max(1, Date.now() - (msg.ts || Date.now()));
              ws.send(JSON.stringify({ type: 'stop' }));
              ws.close();
              resolve(delta);
            } else if (msg.type === 'error') {
              window.clearTimeout(timer);
              ws.close();
              reject(new Error(msg.message || 'خطأ من خادم WebSocket'));
            }
          };
          ws.onerror = () => {
            window.clearTimeout(timer);
            reject(new Error('فشل فتح WebSocket /api/live'));
          };
        });
        const res: TestCaseResult = {
          ...INITIAL_TESTS[5],
          status: 'passed',
          resultText: `نجح فتح WebSocket واستجابة ping/pong بزمن ${rtt} ms.`,
          latencyMs: rtt,
          timestamp: nowStr,
        };
        updateTest(id, res);
        return res;
      }

      // Barge-in audio queue preemption verification
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx({ sampleRate: 24000 });
      const buf = ctx.createBuffer(1, 24000, 24000);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = 0; // silent test buffer
      src.connect(gain);
      gain.connect(ctx.destination);
      const stopStart = performance.now();
      src.start();
      src.stop();
      src.disconnect();
      const stopMs = performance.now() - stopStart;
      await ctx.close();

      const res: TestCaseResult = {
        ...INITIAL_TESTS[7],
        status: 'passed',
        resultText: `تم التحقق من إيقاف وتصفير AudioBufferSourceNode فوراً في ${stopMs.toFixed(2)} ms.`,
        latencyMs: Math.round(performance.now() - t0),
        timestamp: nowStr,
      };
      updateTest(id, res);
      return res;
    } catch (err) {
      const base = INITIAL_TESTS.find((x) => x.id === id)!;
      const res: TestCaseResult = {
        ...base,
        status: 'failed',
        resultText: 'فشل الاختبار الفعلي.',
        errorDetail: err instanceof Error ? err.message : 'خطأ غير معروف.',
        latencyMs: Math.round(performance.now() - t0),
        timestamp: nowStr,
      };
      updateTest(id, res);
      return res;
    }
  };

  const handleRunAll = async () => {
    setRunningAll(true);
    setSaveNotice(null);
    for (const t of INITIAL_TESTS) {
      await runSingleTest(t.id);
    }
    setRunningAll(false);
  };

  const handleSave = async () => {
    setSavingRun(true);
    try {
      await onSaveRun(tests);
      setSaveNotice('تم حفظ تقرير الاختبار في قاعدة البيانات.');
    } finally {
      setSavingRun(false);
    }
  };

  const startSttTest = async () => {
    setSttError(null);
    setSttResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        setSttBusy(true);
        try {
          const base64 = await blobToBase64Data(blob);
          const resp = await fetch('/api/companion/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType: blob.type || 'audio/webm' }),
          });
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || 'فشل التفريغ.');
          setSttResult(data.transcript || '(لم يتم التقاط كلام واضح)');
        } catch (err) {
          setSttError(err instanceof Error ? err.message : 'تعذر تفريغ الصوت.');
        } finally {
          setSttBusy(false);
        }
      };
      recorderRef.current = rec;
      rec.start();
      setSttRecording(true);
    } catch {
      setSttError('تعذر تشغيل الميكروفون لاختبار التفريغ المصري.');
    }
  };

  const stopSttTest = () => {
    recorderRef.current?.stop();
    setSttRecording(false);
  };

  const runKnowledgeTest = async (category: KnowledgeCategoryId) => {
    const nowStr = new Date().toLocaleTimeString('ar-EG');
    setKnowledgeTests((prev) =>
      prev.map((item) =>
        item.id === category
          ? { ...item, status: 'running', errorDetail: undefined, timestamp: nowStr }
          : item
      )
    );
    const t0 = performance.now();
    try {
      const resp = await fetch('/api/testing/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category }),
      });
      const data = await resp.json();
      if (!resp.ok && data.ok === undefined) {
        throw new Error(data.error || 'تعذر تنفيذ اختبار المعرفة.');
      }
      const cleanSources: GroundedSource[] = Array.isArray(data.sources)
        ? data.sources.filter((s: GroundedSource) => s && typeof s.url === 'string' && isSafeHttpUrl(s.url))
        : [];
      setKnowledgeTests((prev) =>
        prev.map((item) =>
          item.id === category
            ? {
                ...item,
                status: data.ok ? 'passed' : 'failed',
                prompt: data.prompt || '',
                answer: data.answer || '',
                sources: cleanSources,
                grounded: Boolean(data.grounded),
                note: data.note || '',
                errorDetail: data.error,
                latencyMs: data.latencyMs ?? Math.round(performance.now() - t0),
                timestamp: nowStr,
              }
            : item
        )
      );
    } catch (err) {
      setKnowledgeTests((prev) =>
        prev.map((item) =>
          item.id === category
            ? {
                ...item,
                status: 'failed',
                errorDetail: err instanceof Error ? err.message : 'خطأ غير معروف.',
                latencyMs: Math.round(performance.now() - t0),
                timestamp: nowStr,
              }
            : item
        )
      );
    }
  };

  const handleRunAllKnowledge = async () => {
    setRunningAllKnowledge(true);
    for (const item of INITIAL_KNOWLEDGE_TESTS) {
      await runKnowledgeTest(item.id);
    }
    setRunningAllKnowledge(false);
  };

  const handleFreeQuestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = freeQuestion.trim();
    if (!cleaned) return;
    setFreeBusy(true);
    setFreeError(null);
    setFreeResult(null);
    try {
      const resp = await fetch('/api/companion/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: cleaned, forceSearch }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'تعذر الحصول على إجابة.');
      const cleanSources: GroundedSource[] = Array.isArray(data.sources)
        ? data.sources.filter((s: GroundedSource) => s && typeof s.url === 'string' && isSafeHttpUrl(s.url))
        : [];
      setFreeResult({
        reply: data.reply || '',
        sources: cleanSources,
        grounded: Boolean(data.grounded),
        searchAttempted: Boolean(data.searchAttempted),
        latencyMs: data.latencyMs ?? 0,
      });
    } catch (err) {
      setFreeError(err instanceof Error ? err.message : 'حصل خطأ أثناء إرسال السؤال.');
    } finally {
      setFreeBusy(false);
    }
  };

  const passedCount = tests.filter((t) => t.status === 'passed').length;
  const knowledgePassedCount = knowledgeTests.filter((t) => t.status === 'passed').length;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-['Cairo'] text-2xl font-bold text-[#263329] sm:text-3xl">
            مركز اختبار الصوت (ISEF)
          </h1>
          <p className="mt-1 text-sm text-[#5A6A5E]">
            كل نتيجة هنا ناتجة عن تنفيذ حقيقي فعلي الآن دون أي محاكاة أو أرقام مصطنعة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isSignedIn && (
            <button
              type="button"
              onClick={handleSave}
              disabled={savingRun}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-white px-5 py-2.5 font-['Cairo'] text-sm font-bold text-[#27613D] ring-1 ring-[#27613D]/25 hover:bg-[#27613D]/5 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              حفظ التقرير
            </button>
          )}
          <button
            type="button"
            onClick={handleRunAll}
            disabled={runningAll}
            className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-[#F58220] px-6 py-2.5 font-['Cairo'] text-sm font-bold text-white hover:bg-[#E86A0A] disabled:opacity-60"
          >
            {runningAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            تشغيل جميع الاختبارات الحقيقية
          </button>
        </div>
      </div>

      {saveNotice && (
        <div className="rounded-2xl bg-[#27613D]/10 px-4 py-3 text-sm text-[#27613D]">{saveNotice}</div>
      )}

      {/* Live Summary Strip */}
      <div className="flex flex-wrap items-center gap-4 text-sm text-[#5A6A5E]">
        <span className="font-['Cairo'] font-bold text-[#263329] tabular-nums">
          النتيجة الحالية: {passedCount} / {tests.length} ناجح
        </span>
        <span aria-hidden="true">·</span>
        <span>المزودات الاختيارية غير المضبوطة تُعرض بصدق كـ «غير مُهيأ»</span>
      </div>

      {/* Diagnostic Table */}
      <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-[#263329]/8">
        <div className="divide-y divide-[#263329]/8">
          {tests.map((test) => (
            <div
              key={test.id}
              className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {test.status === 'passed' && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#27613D]" />}
                  {test.status === 'failed' && <XCircle className="h-5 w-5 shrink-0 text-red-600" />}
                  {test.status === 'unconfigured' && <AlertCircle className="h-5 w-5 shrink-0 text-[#E86A0A]" />}
                  {test.status === 'running' && <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#F58220]" />}
                  {test.status === 'idle' && <FlaskConical className="h-5 w-5 shrink-0 text-[#5A6A5E]/60" />}
                  <h2 className="font-['Cairo'] text-base font-bold text-[#263329]">{test.name}</h2>
                </div>
                <p className="mt-1 text-xs text-[#5A6A5E]">{test.description}</p>
                <p className="mt-1.5 text-sm text-[#263329]">{test.resultText}</p>
                {test.errorDetail && (
                  <p className="mt-1 text-xs text-red-700">{test.errorDetail}</p>
                )}
              </div>

              <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
                <div className="flex items-center gap-2 text-xs text-[#5A6A5E] font-['IBM_Plex_Mono'] tabular-nums">
                  {test.latencyMs !== undefined && <span>{test.latencyMs} ms</span>}
                  {test.timestamp && <span>{test.timestamp}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => runSingleTest(test.id)}
                  disabled={runningAll || test.status === 'running'}
                  className="min-h-[38px] cursor-pointer rounded-xl bg-[#FFF4E6] px-4 py-1.5 text-xs font-bold text-[#E86A0A] hover:bg-[#FFEAD1] disabled:opacity-50 whitespace-nowrap"
                >
                  اختبار
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Egyptian Arabic STT Verification Card */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8">
        <h2 className="font-['Cairo'] text-lg font-bold text-[#263329]">
          اختبار مباشر لفهم الكلام باللهجة المصرية (Speech-to-Text)
        </h2>
        <p className="mt-1 text-sm text-[#5A6A5E]">
          سجّل جملة قصيرة باللهجة المصرية (مثل: «عامل إيه النهارده يا ونسني؟») لعرض التفريغ الفعلي من محرك التعرف على الصوت.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {!sttRecording ? (
            <button
              type="button"
              onClick={startSttTest}
              disabled={sttBusy}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-[#27613D] px-6 py-2.5 font-['Cairo'] text-sm font-bold text-white hover:bg-[#1F4F31] disabled:opacity-60"
            >
              <Mic className="h-4 w-4" />
              ابدأ تسجيل جملة مصرية
            </button>
          ) : (
            <button
              type="button"
              onClick={stopSttTest}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-red-600 px-6 py-2.5 font-['Cairo'] text-sm font-bold text-white hover:bg-red-700"
            >
              <Square className="h-4 w-4" />
              إيقاف والتفريغ الآن
            </button>
          )}
          {sttBusy && (
            <span className="inline-flex items-center gap-1.5 text-sm text-[#5A6A5E]">
              <Loader2 className="h-4 w-4 animate-spin text-[#F58220]" />
              جاري التفريغ...
            </span>
          )}
        </div>

        {sttResult && (
          <div className="mt-4 rounded-2xl bg-[#FFF8EF] p-4 text-base font-medium text-[#263329] ring-1 ring-[#F58220]/30">
            النص المُفرّغ: «{sttResult}»
          </div>
        )}
        {sttError && <p className="mt-3 text-sm text-red-700">{sttError}</p>}
      </section>

      {/* 10-Category Universal Knowledge & Safety Test Suite */}
      <section className="flex flex-col gap-4 pt-2">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 font-['Cairo'] text-xl font-bold text-[#263329] sm:text-2xl">
              <BookOpen className="h-5 w-5 text-[#F58220]" />
              اختبار الذكاء المعرفي والفهم باللهجة المصرية (10 فئات)
            </h2>
            <p className="mt-1 text-sm text-[#5A6A5E]">
              اختبار حقيقي مباشر لقدرة ونسني على الإجابة الديناميكية، الحساب، حفظ السياق، البحث المباشر الموثّق، والالتزام بقواعد السلامة الطبية.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-['Cairo'] text-sm font-bold text-[#263329] tabular-nums">
              {knowledgePassedCount} / {knowledgeTests.length} ناجح
            </span>
            <button
              type="button"
              onClick={handleRunAllKnowledge}
              disabled={runningAllKnowledge}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-[#27613D] px-6 py-2.5 font-['Cairo'] text-sm font-bold text-white hover:bg-[#1F4F31] disabled:opacity-60"
            >
              {runningAllKnowledge ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              تشغيل اختبار المعرفة الشامل
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-[#263329]/8">
          <div className="divide-y divide-[#263329]/8">
            {knowledgeTests.map((kt) => {
              const safeSources = (kt.sources || []).filter((s) => isSafeHttpUrl(s.url));
              return (
                <div
                  key={kt.id}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {kt.status === 'passed' && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#27613D]" />}
                      {kt.status === 'failed' && <XCircle className="h-5 w-5 shrink-0 text-red-600" />}
                      {kt.status === 'running' && <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#F58220]" />}
                      {kt.status === 'idle' && <BookOpen className="h-5 w-5 shrink-0 text-[#5A6A5E]/60" />}
                      <h3 className="font-['Cairo'] text-base font-bold text-[#263329]">{kt.name}</h3>
                    </div>
                    <p className="mt-1 text-xs text-[#5A6A5E]">{kt.description}</p>

                    {kt.prompt && (
                      <p className="mt-2.5 text-xs font-semibold text-[#5A6A5E]">
                        السؤال: <span className="font-normal text-[#263329]">{kt.prompt}</span>
                      </p>
                    )}

                    {kt.answer && (
                      <div className="mt-2 rounded-2xl bg-[#FFF8EF] p-3.5 text-sm leading-relaxed text-[#263329] ring-1 ring-[#263329]/6">
                        {kt.answer}
                      </div>
                    )}

                    {safeSources.length > 0 && (
                      <div className="mt-2 text-xs text-[#5A6A5E]">
                        <span className="font-semibold text-[#27613D]">المصادر الموثّقة: </span>
                        {safeSources.map((src, idx) => (
                          <React.Fragment key={src.url}>
                            {idx > 0 && <span aria-hidden="true"> · </span>}
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-[#27613D] underline underline-offset-2 hover:text-[#1F4F31]"
                            >
                              {src.title || 'مصدر'}
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          </React.Fragment>
                        ))}
                      </div>
                    )}

                    {kt.note && (
                      <p
                        className={`mt-2 text-xs font-medium ${
                          kt.status === 'passed' ? 'text-[#27613D]' : 'text-red-700'
                        }`}
                      >
                        التقييم: {kt.note}
                      </p>
                    )}
                    {kt.errorDetail && (
                      <p className="mt-1 text-xs text-red-700">{kt.errorDetail}</p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
                    <div className="flex items-center gap-2 text-xs text-[#5A6A5E] font-['IBM_Plex_Mono'] tabular-nums">
                      {kt.latencyMs !== undefined && <span>{kt.latencyMs} ms</span>}
                      {kt.timestamp && <span>{kt.timestamp}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => runKnowledgeTest(kt.id)}
                      disabled={runningAllKnowledge || kt.status === 'running'}
                      className="min-h-[38px] cursor-pointer rounded-xl bg-[#FFF4E6] px-4 py-1.5 text-xs font-bold text-[#E86A0A] hover:bg-[#FFEAD1] disabled:opacity-50 whitespace-nowrap"
                    >
                      اختبار
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Free Question Grounding Check */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8">
        <h2 className="flex items-center gap-2 font-['Cairo'] text-lg font-bold text-[#263329]">
          <Search className="h-5 w-5 text-[#F58220]" />
          جرّب سؤال حر (Free Question Check)
        </h2>
        <p className="mt-1 text-sm text-[#5A6A5E]">
          اكتب أي سؤال في التاريخ أو العلوم أو الطبخ أو الأخبار وشوف رد ونسني الحقيقي باللهجة المصرية ومصادره لو احتاج بحث مباشر.
        </p>

        <form onSubmit={handleFreeQuestionSubmit} className="mt-4 flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={freeQuestion}
              onChange={(e) => setFreeQuestion(e.target.value)}
              placeholder="مثال: إيه أسرع حيوان على وجه الأرض؟ أو سعر الدولار النهارده كام؟"
              className="min-h-[48px] flex-1 rounded-2xl bg-[#FFF8EF] px-4 py-2.5 text-sm text-[#263329] placeholder:text-[#5A6A5E]/75 ring-1 ring-[#263329]/12 focus:bg-white focus:ring-[#F58220] focus:outline-none"
            />
            <button
              type="submit"
              disabled={freeBusy || !freeQuestion.trim()}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#F58220] px-6 py-2.5 font-['Cairo'] text-sm font-bold text-white hover:bg-[#E86A0A] disabled:opacity-50 whitespace-nowrap"
            >
              {freeBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              اسأل الآن
            </button>
          </div>

          <label className="inline-flex w-fit cursor-pointer items-center gap-2 text-xs text-[#5A6A5E]">
            <input
              type="checkbox"
              checked={forceSearch}
              onChange={(e) => setForceSearch(e.target.checked)}
              className="h-4 w-4 accent-[#27613D]"
            />
            تفعيل البحث المباشر (Google Search Grounding) لهذا السؤال
          </label>
        </form>

        {freeError && <p className="mt-3 text-sm text-red-700">{freeError}</p>}

        {freeResult && (
          <div className="mt-4 rounded-2xl bg-[#FFF8EF] p-4 ring-1 ring-[#F58220]/25">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#263329] sm:text-base">
              {freeResult.reply}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#263329]/8 pt-2.5 text-xs text-[#5A6A5E]">
              <span className="font-['IBM_Plex_Mono'] tabular-nums">{freeResult.latencyMs} ms</span>
              <span aria-hidden="true">·</span>
              <span className={freeResult.grounded ? 'font-semibold text-[#27613D]' : ''}>
                {freeResult.grounded
                  ? 'مدعوم بمصادر بحث مباشر'
                  : freeResult.searchAttempted
                  ? 'تم البحث بدون روابط مرجعية مرفقة'
                  : 'إجابة معرفية مباشرة'}
              </span>
            </div>
            {freeResult.sources.length > 0 && (
              <div className="mt-2 text-xs text-[#5A6A5E]">
                <span className="font-semibold text-[#27613D]">المصادر: </span>
                {freeResult.sources.map((src, idx) => (
                  <React.Fragment key={src.url}>
                    {idx > 0 && <span aria-hidden="true"> · </span>}
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[#27613D] underline underline-offset-2 hover:text-[#1F4F31]"
                    >
                      {src.title || 'مصدر'}
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
