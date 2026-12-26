import React, { useState } from 'react';
import { Volume2, Save, Check, Loader2, Shield, Phone, HelpCircle } from 'lucide-react';
import {
  VOICE_OPTIONS,
  type ConsentRecord,
  type ElderlyProfile,
  type PersonalityTone,
  type VoiceName,
} from '../types/wansny';

interface SettingsViewProps {
  mode: 'settings' | 'help';
  profile: ElderlyProfile;
  consents: ConsentRecord[];
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onSaveProfile: (next: Omit<ElderlyProfile, 'ownerUid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleConsent: (consentType: ConsentRecord['consentType'], granted: boolean) => Promise<void>;
}

const TONE_OPTIONS: Array<{ id: PersonalityTone; label: string; desc: string }> = [
  { id: 'warm', label: 'دافئ وصبور', desc: 'رفيق مخلص يسمعك باهتمام وهدوء' },
  { id: 'cheerful', label: 'بشوش وودود', desc: 'أسلوب لطيف يضيف بهجة لليوم' },
  { id: 'calm', label: 'هادئ ومطمئن', desc: 'إيقاع بطيء مريح للاستراحة' },
];

const CONSENT_ITEMS: Array<{
  type: ConsentRecord['consentType'];
  title: string;
  desc: string;
}> = [
  {
    type: 'microphone_session',
    title: 'استخدام الميكروفون أثناء الجلسة',
    desc: 'السماح بإرسال الصوت المباشر لمعالجة المحادثة فقط دون حفظ تسجيل خام.',
  },
  {
    type: 'transcript_storage',
    title: 'حفظ نص المحادثات في السجل',
    desc: 'تخزين ملخصات ونصوص المحادثات داخل حسابك الشخصي للرجوع إليها.',
  },
  {
    type: 'family_summary_sharing',
    title: 'مشاركة ملخصات عامة مع العائلة المصرّح لها',
    desc: 'عرض الحالة العامة فقط (عنوان وملخص موجز ومزاج) دون تفاصيل حساسة.',
  },
  {
    type: 'voice_customization',
    title: 'موافقة تخصيص الصوت (Voice Studio)',
    desc: 'موافقة صريحة مسبقة قبل تجهيز أي ملف صوتي شخصي للتخصيص المستقبلي.',
  },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  mode,
  profile,
  consents,
  isSignedIn,
  onRequireSignIn,
  onSaveProfile,
  onToggleConsent,
}) => {
  const [form, setForm] = useState({
    fullName: profile.fullName,
    preferredName: profile.preferredName,
    age: profile.age,
    city: profile.city,
    emergencyContactName: profile.emergencyContactName,
    emergencyContactPhone: profile.emergencyContactPhone,
    assistantPersonality: profile.assistantPersonality,
    voiceName: profile.voiceName,
    privacyShareSummaries: profile.privacyShareSummaries,
    privacyAllowRawAudio: profile.privacyAllowRawAudio,
  });

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [testingVoice, setTestingVoice] = useState<VoiceName | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  if (mode === 'help') {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-3xl bg-white p-8 shadow-sm ring-1 ring-[#263329]/8">
          <HelpCircle className="h-10 w-10 text-[#F58220]" />
          <h1 className="mt-4 font-['Cairo'] text-3xl font-bold text-[#263329]">المساعدة والإرشاد</h1>
          <p className="mt-2 text-base leading-relaxed text-[#5A6A5E]">
            ونسني مصمم ليكون بسيطاً ومريحاً جداً. لا تحتاج أي خبرة تقنية لبدء الكلام.
          </p>

          <div className="mt-8 space-y-5 divide-y divide-[#263329]/8">
            {[
              {
                q: 'إزاي أبدأ أتكلم مع ونسني؟',
                a: 'اضغط على الزرار البرتقالي الكبير «اتكلم مع ونسني دلوقتي»، واسمح للمتصفح باستخدام الميكروفون أول مرة بس. بعدها اتكلم عادي باللهجة المصرية.',
              },
              {
                q: 'هل لازم أضغط الزرار بعد كل جملة؟',
                a: 'لا خالص! المحادثة مستمرة تلقائياً. لما تخلص جملتك ونسني هيفهمك ويرد بصوته وبعدها يرجع يسمعك تاني لوحده.',
              },
              {
                q: 'ينفع أقاطع ونسني لو حبيت أضيف حاجة؟',
                a: 'أيوه، ونسني بيدعم المقاطعة الطبيعية (Barge-in). لو اتكلمت وهو بيرد، هيوقف فوراً ويسمع كلامك الجديد.',
              },
              {
                q: 'هل ونسني شخص حقيقي أو دكتور؟',
                a: 'لا. ونسني مساعد ذكاء اصطناعي للمؤانسة والدردشة اليومية، ولا يدّعي أبداً أنه إنسان أو أحد أفراد الأسرة، ولا يُغني عن الطبيب أو الطوارئ.',
              },
            ].map((item) => (
              <div key={item.q} className="pt-5 first:pt-0">
                <h2 className="font-['Cairo'] text-lg font-bold text-[#263329]">{item.q}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#5A6A5E] sm:text-base">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const handlePreviewVoice = async (voice: VoiceName) => {
    setTestingVoice(voice);
    setVoiceError(null);
    try {
      const resp = await fetch('/api/companion/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `أهلاً بيك يا ${form.preferredName || 'صديقي'}، أنا ونسني، مبسوط إني بتكلم معاك النهارده.`,
          voice,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.audioBase64) {
        throw new Error(data.error || 'تعذر تشغيل عينة الصوت.');
      }
      const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
      await audio.play();
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'تعذر تجربة الصوت الآن.');
    } finally {
      setTestingVoice(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await onSaveProfile(form);
      setSavedMsg(isSignedIn ? 'تم حفظ إعداداتك في حسابك بنجاح.' : 'تم حفظ إعداداتك مؤقتاً على هذا الجهاز.');
    } finally {
      setSaving(false);
    }
  };

  const getConsentGranted = (type: ConsentRecord['consentType']) => {
    const found = consents.find((c) => c.consentType === type);
    if (found) return found.granted;
    return type === 'microphone_session';
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <div>
        <h1 className="font-['Cairo'] text-2xl font-bold text-[#263329] sm:text-3xl">
          إعدادات الملف الشخصي والصوت
        </h1>
        <p className="mt-1 text-sm text-[#5A6A5E]">
          اضبط الاسم الذي يناديك به ونسني، ونبرة صوته، وقواعد الخصوصية والموافقة.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8 sm:p-8">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block font-['Cairo'] text-sm font-bold text-[#263329]">الاسم الكامل</span>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="مثال: محمود أحمد حسن"
              className="min-h-[48px] w-full rounded-2xl bg-[#FFF8EF] px-4 text-sm text-[#263329] ring-1 ring-[#263329]/12 focus:bg-white focus:ring-[#F58220] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-['Cairo'] text-sm font-bold text-[#263329]">
              الاسم المفضّل للنداء
            </span>
            <input
              type="text"
              value={form.preferredName}
              onChange={(e) => setForm({ ...form, preferredName: e.target.value })}
              placeholder="مثال: الحاج محمود"
              className="min-h-[48px] w-full rounded-2xl bg-[#FFF8EF] px-4 text-sm text-[#263329] ring-1 ring-[#263329]/12 focus:bg-white focus:ring-[#F58220] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-['Cairo'] text-sm font-bold text-[#263329]">السن (اختياري)</span>
            <input
              type="text"
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              placeholder="مثال: 68"
              className="min-h-[48px] w-full rounded-2xl bg-[#FFF8EF] px-4 text-sm text-[#263329] ring-1 ring-[#263329]/12 focus:bg-white focus:ring-[#F58220] focus:outline-none tabular-nums"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-['Cairo'] text-sm font-bold text-[#263329]">المدينة</span>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="مثال: القاهرة"
              className="min-h-[48px] w-full rounded-2xl bg-[#FFF8EF] px-4 text-sm text-[#263329] ring-1 ring-[#263329]/12 focus:bg-white focus:ring-[#F58220] focus:outline-none"
            />
          </label>
        </div>

        {/* Emergency Contact */}
        <div className="border-t border-[#263329]/8 pt-6">
          <div className="mb-4 flex items-center gap-2">
            <Phone className="h-5 w-5 text-[#27613D]" />
            <h2 className="font-['Cairo'] text-lg font-bold text-[#263329]">جهة اتصال الطوارئ</h2>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block font-['Cairo'] text-sm font-bold text-[#263329]">اسم القريب</span>
              <input
                type="text"
                value={form.emergencyContactName}
                onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                placeholder="مثال: أحمد محمود (الابن)"
                className="min-h-[48px] w-full rounded-2xl bg-[#FFF8EF] px-4 text-sm text-[#263329] ring-1 ring-[#263329]/12 focus:bg-white focus:ring-[#F58220] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block font-['Cairo'] text-sm font-bold text-[#263329]">رقم الهاتف</span>
              <input
                type="tel"
                dir="ltr"
                value={form.emergencyContactPhone}
                onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                placeholder="+20 100 000 0000"
                className="min-h-[48px] w-full rounded-2xl bg-[#FFF8EF] px-4 text-right font-['IBM_Plex_Mono'] text-sm text-[#263329] ring-1 ring-[#263329]/12 focus:bg-white focus:ring-[#F58220] focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Personality Tone */}
        <div className="border-t border-[#263329]/8 pt-6">
          <h2 className="mb-3 font-['Cairo'] text-lg font-bold text-[#263329]">شخصية وأسلوب ونسني</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {TONE_OPTIONS.map((t) => {
              const active = form.assistantPersonality === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setForm({ ...form, assistantPersonality: t.id })}
                  className={`cursor-pointer rounded-2xl p-4 text-right transition-all ${
                    active
                      ? 'bg-[#FFF4E6] ring-2 ring-[#F58220]'
                      : 'bg-[#FFF8EF] ring-1 ring-[#263329]/10 hover:ring-[#F58220]/40'
                  }`}
                >
                  <div className="font-['Cairo'] text-base font-bold text-[#263329]">{t.label}</div>
                  <div className="mt-1 text-xs text-[#5A6A5E]">{t.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Voice Selection with Real Preview */}
        <div className="border-t border-[#263329]/8 pt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-['Cairo'] text-lg font-bold text-[#263329]">اختر صوت ونسني</h2>
            {voiceError && <span className="text-xs text-red-700">{voiceError}</span>}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {VOICE_OPTIONS.map((v) => {
              const active = form.voiceName === v.id;
              return (
                <div
                  key={v.id}
                  className={`flex flex-col justify-between rounded-2xl p-4 transition-all ${
                    active
                      ? 'bg-[#FFF4E6] ring-2 ring-[#F58220]'
                      : 'bg-[#FFF8EF] ring-1 ring-[#263329]/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, voiceName: v.id })}
                    className="cursor-pointer text-right"
                  >
                    <div className="font-['Cairo'] text-base font-bold text-[#263329]">{v.label}</div>
                    <div className="mt-0.5 text-xs text-[#5A6A5E]">{v.description}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePreviewVoice(v.id)}
                    disabled={testingVoice === v.id}
                    className="mt-3 inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#27613D] ring-1 ring-[#27613D]/20 hover:bg-[#27613D]/5 disabled:opacity-60"
                  >
                    {testingVoice === v.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    اسمع عيّنة الصوت
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#263329]/8 pt-5">
          <div>
            {savedMsg && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#27613D]">
                <Check className="h-4 w-4" />
                {savedMsg}
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#F58220] px-7 py-3 font-['Cairo'] text-base font-bold text-white transition-colors hover:bg-[#E86A0A] disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
            حفظ الإعدادات
          </button>
        </div>
      </form>

      {/* Consent & Privacy Records */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#263329]/8 pb-4">
          <div className="flex items-center gap-2.5">
            <Shield className="h-6 w-6 text-[#27613D]" />
            <h2 className="font-['Cairo'] text-xl font-bold text-[#263329]">سجل الموافقات والخصوصية</h2>
          </div>
          {!isSignedIn && (
            <button
              type="button"
              onClick={onRequireSignIn}
              className="cursor-pointer text-xs font-bold text-[#E86A0A] hover:underline"
            >
              سجّل الدخول لحفظ الموافقات سحابياً
            </button>
          )}
        </div>

        <div className="mt-4 divide-y divide-[#263329]/8">
          {CONSENT_ITEMS.map((item) => {
            const granted = getConsentGranted(item.type);
            return (
              <div key={item.type} className="flex items-center justify-between gap-4 py-4">
                <div>
                  <h3 className="font-['Cairo'] text-base font-bold text-[#263329]">{item.title}</h3>
                  <p className="mt-0.5 text-sm text-[#5A6A5E]">{item.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={granted}
                  onClick={() => (isSignedIn ? onToggleConsent(item.type, !granted) : onRequireSignIn())}
                  className={`relative h-8 w-14 shrink-0 cursor-pointer rounded-full transition-colors ${
                    granted ? 'bg-[#27613D]' : 'bg-[#263329]/20'
                  }`}
                >
                  <span
                    className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                      granted ? 'right-1' : 'right-7'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
