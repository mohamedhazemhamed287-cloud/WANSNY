import React, { useRef, useState } from 'react';
import {
  AudioWaveform,
  Upload,
  Mic,
  Square,
  ShieldCheck,
  Volume2,
  AlertCircle,
  Loader2,
  Save,
} from 'lucide-react';
import { analyzeAudioQuality, type AudioQualityReport } from '../lib/audioUtils';
import {
  VOICE_OPTIONS,
  type IntegrationsStatusResponse,
  type VoiceName,
  type VoiceProfile,
} from '../types/wansny';

interface VoiceStudioViewProps {
  integrationsStatus: IntegrationsStatusResponse | null;
  voiceProfiles: VoiceProfile[];
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onSaveVoiceProfile: (input: Omit<VoiceProfile, 'id' | 'ownerUid' | 'createdAt'>) => Promise<void>;
  onRecordConsent: (granted: boolean) => Promise<string | void>;
}

export const VoiceStudioView: React.FC<VoiceStudioViewProps> = ({
  integrationsStatus,
  voiceProfiles,
  isSignedIn,
  onRequireSignIn,
  onSaveVoiceProfile,
  onRecordConsent,
}) => {
  const elevenStatus = integrationsStatus?.integrations?.elevenlabs;
  const isElevenConfigured = Boolean(elevenStatus?.configured);

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [qualityReport, setQualityReport] = useState<AudioQualityReport | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [profileLabel, setProfileLabel] = useState('');
  const [externalVoiceId, setExternalVoiceId] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [studioNotice, setStudioNotice] = useState<string | null>(null);
  const [studioError, setStudioError] = useState<string | null>(null);

  const [testText, setTestText] = useState('يا أهلاً بيك، عامل إيه النهارده؟ وحشتني الدردشة معاك.');
  const [testVoice, setTestVoice] = useState<VoiceName>('Zephyr');
  const [generatingTest, setGeneratingTest] = useState(false);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStudioError(null);
    setStudioNotice(null);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const url = URL.createObjectURL(file);
    setAudioUrl(url);
    setAnalyzing(true);
    try {
      const report = await analyzeAudioQuality(file);
      setQualityReport(report);
    } catch {
      setStudioError('تعذر تحليل ملف الصوت. استخدم صيغة WAV أو MP3 أو WebM واضحة.');
    } finally {
      setAnalyzing(false);
    }
  };

  const startSampleRecording = async () => {
    setStudioError(null);
    setStudioNotice(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        setAnalyzing(true);
        try {
          const report = await analyzeAudioQuality(blob);
          setQualityReport(report);
        } catch {
          setStudioError('تعذر تحليل العينة المسجلة.');
        } finally {
          setAnalyzing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setStudioError('تعذر الوصول للميكروفون لتسجيل عينة صوتية.');
    }
  };

  const stopSampleRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (!consentChecked) {
      setStudioError('يجب تأكيد الموافقة الصريحة قبل حفظ ملف الصوت.');
      return;
    }
    if (!profileLabel.trim()) {
      setStudioError('اكتب اسماً واضحاً لملف الصوت.');
      return;
    }
    setSavingProfile(true);
    setStudioError(null);
    try {
      const consentId = (await onRecordConsent(true)) || 'voice_customization';
      await onSaveVoiceProfile({
        label: profileLabel.trim(),
        provider: isElevenConfigured ? 'elevenlabs' : 'gemini-live',
        externalVoiceId: externalVoiceId.trim(),
        sampleDurationSec: qualityReport?.durationSec || 0,
        qualityScore: qualityReport?.qualityScore || 0,
        consentId: String(consentId),
        status: isElevenConfigured ? 'ready' : 'provider_unconfigured',
      });
      setProfileLabel('');
      setExternalVoiceId('');
      setStudioNotice('تم حفظ بيانات ملف الصوت والموافقة الصريحة دون تخزين التسجيل الخام.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleTestElevenLabs = async () => {
    setStudioError(null);
    setStudioNotice(null);
    try {
      const resp = await fetch('/api/elevenlabs/test', { method: 'POST' });
      const data = await resp.json();
      if (!resp.ok) {
        setStudioError(data.error || 'خدمة ElevenLabs غير متاحة حالياً.');
        return;
      }
      setStudioNotice(`تم الاتصال بـ ElevenLabs بنجاح (${(data.voices || []).length} أصوات متاحة).`);
    } catch {
      setStudioError('تعذر فحص اتصال ElevenLabs.');
    }
  };

  const handleGenerateArabicAudio = async () => {
    if (!testText.trim()) return;
    setGeneratingTest(true);
    setStudioError(null);
    try {
      const resp = await fetch('/api/companion/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: testText.trim(), voice: testVoice }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.audioBase64) {
        throw new Error(data.error || 'تعذر توليد الصوت العربي.');
      }
      setGeneratedAudioUrl(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : 'تعذر توليد الصوت.');
    } finally {
      setGeneratingTest(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div>
        <h1 className="font-['Cairo'] text-2xl font-bold text-[#263329] sm:text-3xl">
          استوديو الصوت (Voice Studio)
        </h1>
        <p className="mt-1 text-sm text-[#5A6A5E]">
          تجهيز عينات الصوت المصرّح بها، فحص جودتها الحقيقي، وإدارة تكامل ElevenLabs المستقبلي.
        </p>
      </div>

      {/* Honest Provider Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#263329]/8">
        <div className="flex items-start gap-3">
          <AlertCircle
            className={`mt-0.5 h-5 w-5 shrink-0 ${isElevenConfigured ? 'text-[#27613D]' : 'text-[#E86A0A]'}`}
          />
          <div>
            <div className="font-['Cairo'] text-base font-bold text-[#263329]">
              حالة ElevenLabs:{' '}
              {isElevenConfigured ? 'مُهيأ على الخادم' : 'غير مُهيأ بعد (وضع التجهيز فقط)'}
            </div>
            <p className="mt-0.5 text-sm text-[#5A6A5E]">
              {elevenStatus?.detail ||
                'ميزة استنساخ الصوت عبر ElevenLabs متوقفة بأمان حتى يتم ضبط مفتاح المزود واختباره فعلياً. يمكنك حالياً اختبار توليد الكلام العربي الفوري عبر محرك TTS النشط.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleTestElevenLabs}
          className="min-h-[42px] cursor-pointer rounded-xl bg-[#FFF4E6] px-4 py-2 text-xs font-bold text-[#E86A0A] ring-1 ring-[#F58220]/30 hover:bg-[#FFEAD1] whitespace-nowrap"
        >
          فحص اتصال ElevenLabs
        </button>
      </div>

      {studioError && (
        <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">
          {studioError}
        </div>
      )}
      {studioNotice && (
        <div className="rounded-2xl bg-[#27613D]/10 px-4 py-3 text-sm text-[#27613D] ring-1 ring-[#27613D]/20">
          {studioNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sample Upload & Signal Quality Check */}
        <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8 lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-[#263329]/8 pb-4">
            <AudioWaveform className="h-5 w-5 text-[#F58220]" />
            <h2 className="font-['Cairo'] text-lg font-bold text-[#263329]">
              تحليل جودة عينة الصوت
            </h2>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <label className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-[#FFF4E6] px-5 py-2.5 font-['Cairo'] text-sm font-bold text-[#263329] ring-1 ring-[#F58220]/35 hover:bg-[#FFEAD1]">
              <Upload className="h-4 w-4 text-[#F58220]" />
              رفع ملف صوتي
              <input type="file" accept="audio/*" onChange={handleFileChange} className="sr-only" />
            </label>

            {!recording ? (
              <button
                type="button"
                onClick={startSampleRecording}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-[#F58220] px-5 py-2.5 font-['Cairo'] text-sm font-bold text-white hover:bg-[#E86A0A]"
              >
                <Mic className="h-4 w-4" />
                تسجيل عينة بالميكروفون
              </button>
            ) : (
              <button
                type="button"
                onClick={stopSampleRecording}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-red-600 px-5 py-2.5 font-['Cairo'] text-sm font-bold text-white hover:bg-red-700"
              >
                <Square className="h-4 w-4" />
                إيقاف التسجيل
              </button>
            )}
          </div>

          {audioUrl && (
            <div className="mt-5 rounded-2xl bg-[#FFF8EF] p-4">
              <div className="mb-2 text-xs font-bold text-[#5A6A5E]">معاينة العينة الأصلية (محلياً على جهازك فقط)</div>
              <audio controls src={audioUrl} className="w-full" />
            </div>
          )}

          {analyzing && (
            <div className="mt-4 flex items-center gap-2 text-sm text-[#5A6A5E]">
              <Loader2 className="h-4 w-4 animate-spin text-[#F58220]" />
              جاري قياس الإشارة الصوتية...
            </div>
          )}

          {qualityReport && (
            <div className="mt-5 space-y-3 rounded-2xl bg-[#FFF8EF] p-5 ring-1 ring-[#263329]/8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-['Cairo'] text-base font-bold text-[#263329]">
                  تقييم جودة التسجيل: {qualityReport.label}
                </span>
                <span className="font-['IBM_Plex_Mono'] text-sm font-semibold text-[#27613D] tabular-nums">
                  {qualityReport.qualityScore}/100
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs text-[#5A6A5E] sm:grid-cols-4">
                <div>
                  <div>المدة</div>
                  <div className="font-['IBM_Plex_Mono'] text-sm font-semibold text-[#263329] tabular-nums">
                    {qualityReport.durationSec} s
                  </div>
                </div>
                <div>
                  <div>التردد</div>
                  <div className="font-['IBM_Plex_Mono'] text-sm font-semibold text-[#263329] tabular-nums">
                    {qualityReport.sampleRate} Hz
                  </div>
                </div>
                <div>
                  <div>المتوسط (RMS)</div>
                  <div className="font-['IBM_Plex_Mono'] text-sm font-semibold text-[#263329] tabular-nums">
                    {qualityReport.rmsDb} dB
                  </div>
                </div>
                <div>
                  <div>التشبّع</div>
                  <div className="font-['IBM_Plex_Mono'] text-sm font-semibold text-[#263329] tabular-nums">
                    {qualityReport.clippingPercent}%
                  </div>
                </div>
              </div>
              <ul className="space-y-1 text-xs text-[#263329]">
                {qualityReport.notes.map((n) => (
                  <li key={n}>• {n}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Save Metadata + Explicit Consent */}
          <form onSubmit={handleSaveProfile} className="mt-6 space-y-4 border-t border-[#263329]/8 pt-5">
            <h3 className="font-['Cairo'] text-base font-bold text-[#263329]">حفظ ملف الصوت والموافقة</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={profileLabel}
                onChange={(e) => setProfileLabel(e.target.value)}
                placeholder="اسم الملف الصوتي (مثال: صوت العائلة)"
                className="min-h-[46px] rounded-xl bg-[#FFF8EF] px-4 text-sm ring-1 ring-[#263329]/12 focus:ring-[#F58220] focus:outline-none"
              />
              <input
                type="text"
                dir="ltr"
                value={externalVoiceId}
                onChange={(e) => setExternalVoiceId(e.target.value)}
                placeholder="Voice ID (اختياري لـ ElevenLabs)"
                className="min-h-[46px] rounded-xl bg-[#FFF8EF] px-4 text-right font-['IBM_Plex_Mono'] text-xs ring-1 ring-[#263329]/12 focus:ring-[#F58220] focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[#263329]">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-1 accent-[#27613D]"
              />
              <span>
                أُقر بالموافقة الصريحة لصاحب الصوت على استخدام بيانات العينة فقط لأغراض تخصيص ونسني المستقبلية، وأعلم أنه لا يتم تخزين الصوت الخام افتراضياً.
              </span>
            </label>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-2xl bg-[#27613D] px-6 py-2.5 font-['Cairo'] text-sm font-bold text-white hover:bg-[#1F4F31] disabled:opacity-60"
            >
              {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              حفظ الملف وسجل الموافقة
            </button>
          </form>
        </section>

        {/* Live Arabic TTS Test & Saved Profiles */}
        <section className="flex flex-col gap-6 lg:col-span-5">
          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8">
            <div className="flex items-center gap-2 border-b border-[#263329]/8 pb-4">
              <Volume2 className="h-5 w-5 text-[#27613D]" />
              <h2 className="font-['Cairo'] text-lg font-bold text-[#263329]">تجربة توليد الصوت العربي</h2>
            </div>

            <div className="mt-4 space-y-3">
              <select
                value={testVoice}
                onChange={(e) => setTestVoice(e.target.value as VoiceName)}
                className="min-h-[44px] w-full rounded-xl bg-[#FFF8EF] px-3 text-sm ring-1 ring-[#263329]/12 focus:ring-[#F58220] focus:outline-none"
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} — {v.description}
                  </option>
                ))}
              </select>

              <textarea
                rows={3}
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                className="w-full rounded-xl bg-[#FFF8EF] p-3.5 text-sm leading-relaxed ring-1 ring-[#263329]/12 focus:ring-[#F58220] focus:outline-none"
              />

              <button
                type="button"
                onClick={handleGenerateArabicAudio}
                disabled={generatingTest || !testText.trim()}
                className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#F58220] px-5 py-2.5 font-['Cairo'] text-sm font-bold text-white hover:bg-[#E86A0A] disabled:opacity-60"
              >
                {generatingTest ? <Loader2 className="h-4 w-4 animate-spin" /> : <Volume2 className="h-4 w-4" />}
                توليد وتشغيل الصوت
              </button>

              {generatedAudioUrl && (
                <div className="pt-2">
                  <audio controls src={generatedAudioUrl} className="w-full" />
                </div>
              )}
            </div>
          </div>

          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8">
            <div className="flex items-center gap-2 border-b border-[#263329]/8 pb-3">
              <ShieldCheck className="h-5 w-5 text-[#27613D]" />
              <h2 className="font-['Cairo'] text-base font-bold text-[#263329]">ملفات الأصوات المحفوظة</h2>
            </div>
            {voiceProfiles.length === 0 ? (
              <p className="py-5 text-sm text-[#5A6A5E]">لا توجد ملفات أصوات مخصصة محفوظة بعد.</p>
            ) : (
              <ul className="divide-y divide-[#263329]/8">
                {voiceProfiles.map((vp) => (
                  <li key={vp.id} className="py-3 text-sm">
                    <div className="font-['Cairo'] font-bold text-[#263329]">{vp.label}</div>
                    <div className="mt-0.5 text-xs text-[#5A6A5E]">
                      جودة: {vp.qualityScore}/100 · {vp.provider} ·{' '}
                      {vp.status === 'ready' ? 'جاهز' : 'بانتظار ضبط المزود'}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
