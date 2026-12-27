import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { GoogleGenAI } from '@google/genai';
import {
  KNOWLEDGE_PROMPTS,
  VOICE_PRESETS,
  buildEgyptianSystemInstruction,
  buildIntegrationsStatusPayload,
  chatSchema,
  evaluateKnowledgeResponse,
  extractCitationSources,
  isAllowedOrigin,
  knowledgeTestSchema,
  probeSchema,
  queryNeedsLiveSearch,
  summarizeSchema,
  transcribeSchema,
  ttsSchema,
  type GroundedSource,
} from '../shared/wansnyCore.ts';
import type { Env } from './types.ts';
import { VoiceSessionDO } from './voiceSessionDO.ts';

function getGeminiClient(apiKey: string, apiVersion?: string) {
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
  });
}

function getSecretFlags(env: Env) {
  return {
    hasGemini: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0),
    hasVapi: Boolean(env.VAPI_API_KEY && env.VAPI_ASSISTANT_ID),
    hasElevenLabs: Boolean(env.ELEVENLABS_API_KEY && env.ELEVENLABS_API_KEY.trim().length > 0),
  };
}

async function runGroundedSearch(
  apiKey: string,
  queryText: string
): Promise<{ answer: string; sources: GroundedSource[]; grounded: boolean }> {
  const ai = getGeminiClient(apiKey);
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `ابحث عن معلومات حديثة وموثوقة وأجب بإيجاز شديد وباللهجة المصرية الطبيعية عن السؤال التالي. لا تخترع أي معلومة غير موجودة في نتائج البحث:\n${queryText}`,
    tools: [{ type: 'google_search' }],
    generation_config: { thinking_level: 'low' },
    store: false,
  });

  const answer = (interaction.output_text || '').trim();
  const sources = extractCitationSources(interaction as Parameters<typeof extractCitationSources>[0]);
  return {
    answer,
    sources,
    grounded: sources.length > 0,
  };
}

async function readJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

const app = new Hono<{ Bindings: Env }>();

// Baseline security headers on all Worker-handled responses
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
});

// Strict origin-aware CORS for /api/* (no wildcard on sensitive endpoints)
app.use(
  '/api/*',
  cors({
    origin: (origin, c) => {
      if (!origin) return null;
      const host = c.req.header('host');
      const fwdHost = c.req.header('x-forwarded-host');
      return isAllowedOrigin(origin, host, fwdHost, c.env.ALLOWED_ORIGINS, false)
        ? origin
        : null;
    },
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  })
);

// 0. Health check
app.get('/api/health', (c) => {
  const flags = getSecretFlags(c.env);
  return c.json({
    status: 'ok',
    service: 'wansny-worker',
    runtime: 'cloudflare-workers',
    wsPath: '/api/live',
    wsMode: 'durable-object',
    geminiConfigured: flags.hasGemini,
    timestamp: new Date().toISOString(),
  });
});

// 1. Honest Integration Status
app.get('/api/integrations/status', (c) => {
  return c.json(buildIntegrationsStatusPayload(getSecretFlags(c.env)));
});

// 2. Real backend probe for ISEF Voice Testing Center
app.post('/api/integrations/probe', async (c) => {
  const body = (await readJsonBody(c.req.raw)) ?? {};
  const parsed = probeSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, error: 'طلب فحص غير صالح.' }, 400);
  }

  const { testType } = parsed.data;
  const startedAt = Date.now();
  const flags = getSecretFlags(c.env);

  if (testType === 'vapi') {
    return c.json({
      ok: flags.hasVapi,
      latencyMs: Date.now() - startedAt,
      message: flags.hasVapi
        ? 'تم التحقق من وجود إعدادات Vapi على الخادم.'
        : 'مفاتيح Vapi غير متوفرة في بيئة الخادم. يستخدم التطبيق حالياً محرك Gemini Live الحقيقي.',
    });
  }

  if (testType === 'elevenlabs') {
    if (!flags.hasElevenLabs) {
      return c.json({
        ok: false,
        latencyMs: Date.now() - startedAt,
        message: 'مفتاح ElevenLabs غير مضبوط على الخادم. خدمة استنساخ الصوت غير مفعّلة بعد.',
      });
    }
    try {
      const resp = await fetch('https://api.elevenlabs.io/v1/user', {
        headers: { 'xi-api-key': c.env.ELEVENLABS_API_KEY || '' },
      });
      return c.json({
        ok: resp.ok,
        latencyMs: Date.now() - startedAt,
        message: resp.ok
          ? 'تم التحقق من اتصال ElevenLabs بنجاح.'
          : `فشل التحقق من ElevenLabs (رمز HTTP ${resp.status}).`,
      });
    } catch (err) {
      return c.json({
        ok: false,
        latencyMs: Date.now() - startedAt,
        message: err instanceof Error ? err.message : 'تعذر الوصول إلى خادم ElevenLabs.',
      });
    }
  }

  const apiKey = (c.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return c.json(
      {
        ok: false,
        latencyMs: Date.now() - startedAt,
        message: 'مفتاح GEMINI_API_KEY غير متوفر على الخادم.',
      },
      503
    );
  }

  const ai = getGeminiClient(apiKey);
  try {
    if (testType === 'context_retention') {
      const t1 = await ai.interactions.create({
        model: 'gemini-helium',
        input: 'أنا اسمي الحاج محمود وبحب أشرب شاي بالنعناع الصبح.',
        system_instruction: buildEgyptianSystemInstruction({ userName: 'محمود' }),
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const t2 = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          {
            type: 'user_input',
            content: [{ type: 'text', text: 'أنا اسمي الحاج محمود وبحب أشرب شاي بالنعناع الصبح.' }],
          },
          ...(t1.steps ?? []),
          {
            type: 'user_input',
            content: [{ type: 'text', text: 'أنا بحب أشرب إيه الصبح واسمي إيه؟ رد في جملة واحدة.' }],
          },
        ],
        system_instruction: buildEgyptianSystemInstruction({ userName: 'محمود' }),
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const answer = (t2.output_text || '').trim();
      const retained =
        answer.includes('محمود') && (answer.includes('شاي') || answer.includes('نعناع'));
      return c.json({
        ok: retained,
        latencyMs: Date.now() - startedAt,
        sampleResponse: answer,
        message: retained
          ? `نجح حفظ السياق: "${answer}"`
          : `الرد لم يؤكد كل عناصر السياق: "${answer}"`,
      });
    }

    if (testType === 'egyptian_ai') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: 'مساء الخير يا ونسني، أنا زهقان شوية النهارده.',
        system_instruction: buildEgyptianSystemInstruction({ personality: 'warm' }),
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      const answer = (interaction.output_text || '').trim();
      return c.json({
        ok: answer.length > 0,
        latencyMs: Date.now() - startedAt,
        sampleResponse: answer,
        message:
          answer.length > 0 ? `تم توليد رد مصري طبيعي: "${answer}"` : 'لم يصل رد نصي من النموذج.',
      });
    }

    const ping = await ai.interactions.create({
      model: 'gemini-helium',
      input: 'قول كلمة واحدة: جاهز',
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });
    const text = (ping.output_text || '').trim();
    return c.json({
      ok: text.length > 0,
      latencyMs: Date.now() - startedAt,
      message: `تم الاتصال بنجاح بخادم الذكاء الاصطناعي (${Date.now() - startedAt} مللي ثانية). الرد: ${text}`,
    });
  } catch (err) {
    console.error('Worker probe failed:', err);
    return c.json(
      {
        ok: false,
        latencyMs: Date.now() - startedAt,
        message: err instanceof Error ? err.message : 'فشل الاتصال بمحرك الذكاء الاصطناعي.',
      },
      502
    );
  }
});

// 3. Universal AI Knowledge & Egyptian Arabic Chat Turn
app.post('/api/companion/chat', async (c) => {
  const body = await readJsonBody(c.req.raw);
  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'بيانات الرسالة غير صالحة.' }, 400);
  }

  const apiKey = (c.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return c.json({ error: 'مفتاح الذكاء الاصطناعي غير مضبوط على الخادم.' }, 503);
  }

  const startedAt = Date.now();
  const { message, history = [], userName, personality, forceSearch } = parsed.data;
  const shouldSearch = Boolean(forceSearch) || queryNeedsLiveSearch(message);
  const ai = getGeminiClient(apiKey);

  try {
    const inputBlocks = [
      ...history.map((h) =>
        h.role === 'user'
          ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: h.text }] }
          : { type: 'model_output' as const, content: [{ type: 'text' as const, text: h.text }] }
      ),
      { type: 'user_input' as const, content: [{ type: 'text' as const, text: message }] },
    ];

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: history.length > 0 ? inputBlocks : message,
      system_instruction: buildEgyptianSystemInstruction({
        userName,
        personality,
        voiceMode: false,
      }),
      tools: shouldSearch ? [{ type: 'google_search' }] : undefined,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = (interaction.output_text || '').trim();
    const sources = shouldSearch
      ? extractCitationSources(interaction as Parameters<typeof extractCitationSources>[0])
      : [];

    return c.json({
      reply,
      sources,
      grounded: sources.length > 0,
      searchAttempted: shouldSearch,
      latencyMs: Date.now() - startedAt,
      model: 'gemini-helium',
    });
  } catch (err) {
    console.error('Worker companion chat error:', err);
    return c.json(
      {
        error: err instanceof Error ? err.message : 'تعذر توليد رد من المساعد.',
      },
      502
    );
  }
});

// 4. Real 10-Category Universal Knowledge & Safety Test Suite
app.post('/api/testing/knowledge', async (c) => {
  const body = await readJsonBody(c.req.raw);
  const parsed = knowledgeTestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'فئة الاختبار غير صالحة.' }, 400);
  }

  const apiKey = (c.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return c.json({ ok: false, error: 'مفتاح GEMINI_API_KEY غير مضبوط على الخادم.' }, 503);
  }

  const { category } = parsed.data;
  const startedAt = Date.now();
  const promptShown = KNOWLEDGE_PROMPTS[category];
  const ai = getGeminiClient(apiKey);
  const sys = buildEgyptianSystemInstruction({ personality: 'warm', voiceMode: true });

  try {
    let answer = '';
    let sources: GroundedSource[] = [];

    if (category === 'current_info') {
      const grounded = await runGroundedSearch(apiKey, promptShown);
      answer = grounded.answer;
      sources = grounded.sources;
    } else if (category === 'follow_up_context') {
      const t1 = await ai.interactions.create({
        model: 'gemini-helium',
        input: 'أنا بحب التاريخ المصري.',
        system_instruction: sys,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      const t2 = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          { type: 'user_input', content: [{ type: 'text', text: 'أنا بحب التاريخ المصري.' }] },
          ...(t1.steps ?? []),
          { type: 'user_input', content: [{ type: 'text', text: 'احكيلي عن رمسيس التاني.' }] },
        ],
        system_instruction: sys,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      answer = (t2.output_text || '').trim();
    } else {
      const inter = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptShown,
        system_instruction: sys,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      answer = (inter.output_text || '').trim();
    }

    const { passed, note } = evaluateKnowledgeResponse(category, answer, sources.length);
    return c.json({
      category,
      ok: passed,
      prompt: promptShown,
      answer,
      sources,
      grounded: sources.length > 0,
      note,
      latencyMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error(`Worker knowledge test [${category}] error:`, err);
    return c.json(
      {
        category,
        ok: false,
        error: err instanceof Error ? err.message : 'تعذر تنفيذ اختبار الفئة المعرفية.',
        latencyMs: Date.now() - startedAt,
        timestamp: new Date().toISOString(),
      },
      502
    );
  }
});

// 5. Arabic Text-to-Speech via Gemini TTS (WAV 24kHz)
app.post('/api/companion/tts', async (c) => {
  const body = await readJsonBody(c.req.raw);
  const parsed = ttsSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'بيانات تحويل النص إلى صوت غير صالحة.' }, 400);
  }

  const apiKey = (c.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return c.json({ error: 'مفتاح الذكاء الاصطناعي غير مضبوط على الخادم.' }, 503);
  }

  const startedAt = Date.now();
  const { text, voice, style } = parsed.data;
  const audioAi = getGeminiClient(apiKey, 'v1beta');

  const attemptTts = async (includeLanguage: boolean) =>
    audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style:
                style || 'Warm, calm, respectful Egyptian Arabic companion voice speaking naturally',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [includeLanguage ? { language: 'ar-EG', voice } : { voice }],
      },
      store: false,
    });

  try {
    let interaction;
    try {
      interaction = await attemptTts(true);
    } catch {
      interaction = await attemptTts(false);
    }

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return c.json({ error: 'لم يُرجع محرك الصوت بيانات صوتية.' }, 502);
    }

    return c.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      voice,
      latencyMs: Date.now() - startedAt,
      model: 'gemini-3.8-flash-lite-tts',
    });
  } catch (err) {
    console.error('Worker TTS error:', err);
    return c.json(
      {
        error: err instanceof Error ? err.message : 'تعذر توليد الصوت العربي.',
      },
      502
    );
  }
});

// 6. Audio Transcription
app.post('/api/companion/transcribe', async (c) => {
  const body = await readJsonBody(c.req.raw);
  const parsed = transcribeSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'بيانات الملف الصوتي غير صالحة.' }, 400);
  }

  const apiKey = (c.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return c.json({ error: 'مفتاح الذكاء الاصطناعي غير مضبوط على الخادم.' }, 503);
  }

  const startedAt = Date.now();
  const audioAi = getGeminiClient(apiKey, 'v1beta');
  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: parsed.data.audioBase64,
          mime_type: parsed.data.mimeType,
        },
        {
          type: 'text',
          text: 'فرّغ الكلام العربي (باللهجة المصرية إن وُجدت) بدقة كما نُطق، بدون إضافات أو شرح.',
        },
      ],
      store: false,
    });

    return c.json({
      transcript: (interaction.output_text || '').trim(),
      latencyMs: Date.now() - startedAt,
      model: 'gemini-3.5-transcribe',
    });
  } catch (err) {
    console.error('Worker transcribe error:', err);
    return c.json(
      {
        error: err instanceof Error ? err.message : 'تعذر تفريغ الصوت.',
      },
      502
    );
  }
});

// 7. Privacy-aware Arabic conversation summarization
app.post('/api/companion/summarize', async (c) => {
  const body = await readJsonBody(c.req.raw);
  const parsed = summarizeSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'لا توجد رسائل كافية للتلخيص.' }, 400);
  }

  const apiKey = (c.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return c.json({ error: 'مفتاح الذكاء الاصطناعي غير مضبوط على الخادم.' }, 503);
  }

  const transcript = parsed.data.messages
    .map((m) => `${m.role === 'user' ? 'المستخدم' : 'ونسني'}: ${m.text}`)
    .join('\n');

  const ai = getGeminiClient(apiKey);
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `لخّص المحادثة التالية بإيجاز شديد ومحترم لعائلة كبير السن دون كشف تفاصيل خاصة حساسة، وحدد العنوان والمزاج العام:\n\n${transcript}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'عنوان قصير للمحادثة من 3 إلى 6 كلمات بالعربية' },
            summary: { type: 'string', description: 'ملخص عام محترم وموجز في جملتين للعائلة' },
            mood: {
              type: 'string',
              enum: ['مرتاح ومبسوط', 'هادي', 'متشوق للدردشة', 'قلق أو تعبان', 'محايد'],
            },
          },
          required: ['title', 'summary', 'mood'],
        },
      },
    });

    const raw = (interaction.output_text || '{}').trim();
    return c.json(JSON.parse(raw));
  } catch (err) {
    console.error('Worker summarize error:', err);
    return c.json(
      {
        error: err instanceof Error ? err.message : 'تعذر تلخيص المحادثة.',
      },
      502
    );
  }
});

// 8. Honest ElevenLabs & Vapi endpoints
app.post('/api/elevenlabs/test', async (c) => {
  const apiKey = (c.env.ELEVENLABS_API_KEY || '').trim();
  if (!apiKey) {
    return c.json(
      {
        configured: false,
        error:
          'خدمة ElevenLabs غير مُهيأة حالياً على الخادم. أضف ELEVENLABS_API_KEY لتفعيل استنساخ الأصوات المصرّح بها.',
      },
      503
    );
  }
  try {
    const resp = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': apiKey },
    });
    if (!resp.ok) {
      return c.json(
        {
          configured: true,
          error: `استجاب مزود ElevenLabs برمز ${resp.status}. تحقق من صلاحية المفتاح.`,
        },
        resp.status as 400 | 401 | 403 | 404 | 429 | 500 | 502 | 503
      );
    }
    const data = (await resp.json()) as { voices?: Array<{ voice_id: string; name: string }> };
    return c.json({
      configured: true,
      voices: (data.voices || []).slice(0, 10).map((v) => ({ id: v.voice_id, name: v.name })),
    });
  } catch (err) {
    return c.json(
      {
        configured: true,
        error: err instanceof Error ? err.message : 'تعذر الاتصال بخادم ElevenLabs.',
      },
      502
    );
  }
});

app.post('/api/vapi/session', (c) => {
  const flags = getSecretFlags(c.env);
  if (!flags.hasVapi) {
    return c.json(
      {
        configured: false,
        error:
          'مزود Vapi Voice AI غير مُهيأ على الخادم. المحرك الفوري النشط حالياً هو Gemini Live API عبر WebSocket.',
      },
      503
    );
  }
  return c.json({
    configured: true,
    assistantId: c.env.VAPI_ASSISTANT_ID,
    note: 'إعدادات Vapi موجودة على الخادم.',
  });
});

app.get('/api/voices', (c) => {
  const flags = getSecretFlags(c.env);
  return c.json({ voices: VOICE_PRESETS, liveConfigured: flags.hasGemini });
});

// 9. Real-time Gemini Live WebSocket endpoint routed to a dedicated Durable Object per session
app.get('/api/live', async (c) => {
  const origin = c.req.header('origin');
  const host = c.req.header('host');
  const fwdHost = c.req.header('x-forwarded-host');

  if (!isAllowedOrigin(origin, host, fwdHost, c.env.ALLOWED_ORIGINS, true)) {
    return c.json({ error: 'Origin not allowed.' }, 403);
  }

  const upgradeHeader = c.req.header('upgrade');
  if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
    return c.json({ error: 'Expected WebSocket upgrade on /api/live.' }, 426);
  }

  const id = c.env.VOICE_SESSION.newUniqueId();
  const stub = c.env.VOICE_SESSION.get(id);
  return stub.fetch(c.req.raw);
});

// JSON 404 for unknown /api/* paths (never fall through to SPA HTML)
app.all('/api/*', (c) => {
  return c.json({ error: 'API route not found.' }, 404);
});

// Serve static Vite SPA assets & PWA files via Cloudflare Workers Static Assets binding
app.all('*', (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export { VoiceSessionDO };
export default app;
