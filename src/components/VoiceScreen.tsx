import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  PhoneOff,
  Hand,
  Save,
  Send,
  Trash2,
  Volume2,
  AlertCircle,
  Check,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { VoiceOrb } from './VoiceOrb';
import { OFFICIAL_LOGO_URL, type VoiceState } from '../types/wansny';
import type { UseVoiceCompanionReturn } from '../hooks/useVoiceCompanion';

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface VoiceScreenProps {
  companion: UseVoiceCompanionReturn;
  userName: string;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onSaveConversation: () => Promise<void>;
  isSaving: boolean;
  savedNotice: string | null;
}

const STATE_LABELS: Record<VoiceState, string> = {
  idle: 'جاهز للبدء',
  connecting: 'جاري الاتصال',
  listening: 'يستمع إليك الآن',
  processing: 'يحلّل كلامك',
  thinking: 'يفكّر في الرد',
  generating: 'يجهّز الصوت',
  speaking: 'يتحدث الآن',
  interrupted: 'توقّف للاستماع لك',
  disconnected: 'تم إنهاء الجلسة',
  error: 'يوجد خطأ',
};

export const VoiceScreen: React.FC<VoiceScreenProps> = ({
  companion,
  userName,
  isSignedIn,
  onRequireSignIn,
  onSaveConversation,
  isSaving,
  savedNotice,
}) => {
  const [draftText, setDraftText] = useState('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const {
    voiceState,
    statusMessage,
    errorMessage,
    isConnected,
    isMuted,
    inputLevel,
    outputLevel,
    latencyMs,
    engineLabel,
    messages,
    startSession,
    stopSession,
    toggleMute,
    sendTextTurn,
    clearTranscript,
    interruptPlayback,
  } = companion;

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, messages[messages.length - 1]?.text]);

  const handlePrimaryOrbClick = () => {
    if (voiceState === 'idle' || voiceState === 'disconnected' || voiceState === 'error') {
      startSession();
    } else if (voiceState === 'speaking') {
      interruptPlayback();
    } else {
      toggleMute();
    }
  };

  const handleSubmitText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim()) return;
    const toSend = draftText.trim();
    setDraftText('');
    await sendTextTurn(toSend);
  };

  const isActiveCall =
    isConnected ||
    voiceState === 'connecting' ||
    voiceState === 'listening' ||
    voiceState === 'processing' ||
    voiceState === 'thinking' ||
    voiceState === 'generating' ||
    voiceState === 'speaking' ||
    voiceState === 'interrupted';

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-stretch">
      {/* Main Voice Stage */}
      <section className="flex flex-col justify-between rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8 sm:p-8 lg:col-span-7">
        {/* Top Metadata Bar (clean unboxed text with typographic separators) */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#263329]/8 pb-5">
          <div className="flex items-center gap-3">
            <img
              src={OFFICIAL_LOGO_URL}
              alt="ونسني"
              referrerPolicy="no-referrer"
              className="wansny-logo-blend h-11 w-auto object-contain"
            />
            <div>
              <h1 className="font-['Cairo'] text-xl font-bold text-[#263329]">
                {userName ? `أهلاً يا ${userName}` : 'جلسة ونسني الصوتية'}
              </h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#5A6A5E]">
                <span>{STATE_LABELS[voiceState]}</span>
                <span aria-hidden="true">·</span>
                <span>{engineLabel}</span>
                {latencyMs !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-['IBM_Plex_Mono'] tabular-nums">{latencyMs} ms</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-[#5A6A5E]">
            {isConnected ? (
              <span className="inline-flex items-center gap-1.5 text-[#27613D]">
                <span className="h-2 w-2 rounded-full bg-[#27613D]" aria-hidden="true" />
                متصل الآن
              </span>
            ) : (
              <span>غير متصل بالميكروفون</span>
            )}
          </div>
        </div>

        {/* Center Voice Orb */}
        <div className="my-6 flex flex-col items-center justify-center text-center sm:my-8">
          <VoiceOrb
            state={voiceState}
            inputLevel={inputLevel}
            outputLevel={outputLevel}
            isMuted={isMuted}
            onPrimaryClick={handlePrimaryOrbClick}
            size="lg"
          />

          <p className="mt-5 max-w-md font-['Cairo'] text-lg font-semibold text-[#263329] sm:text-xl">
            {statusMessage}
          </p>

          {/* Real Audio Level Indicators (zero fake activity) */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-6 text-xs text-[#5A6A5E]">
            <div className="flex items-center gap-2">
              <Mic className="h-3.5 w-3.5 text-[#F58220]" />
              <span>صوتك</span>
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#263329]/10">
                <div
                  className="h-full rounded-full bg-[#F58220] transition-transform duration-75 origin-right"
                  style={{ transform: `scaleX(${isConnected && !isMuted ? Math.max(0.02, inputLevel) : 0})` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Volume2 className="h-3.5 w-3.5 text-[#27613D]" />
              <span>صوت ونسني</span>
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#263329]/10">
                <div
                  className="h-full rounded-full bg-[#27613D] transition-transform duration-75 origin-right"
                  style={{ transform: `scaleX(${voiceState === 'speaking' ? Math.max(0.05, outputLevel) : 0})` }}
                />
              </div>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 flex w-full max-w-md items-start gap-2.5 rounded-2xl bg-red-50 px-4 py-3 text-right text-sm text-red-800 ring-1 ring-red-200"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Big Accessible Primary Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[#263329]/8 pt-5">
          {!isActiveCall ? (
            <button
              type="button"
              onClick={startSession}
              className="inline-flex min-h-[54px] flex-1 cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-[#F58220] px-7 py-3.5 font-['Cairo'] text-base font-bold text-white shadow-sm transition-colors hover:bg-[#E86A0A] whitespace-nowrap sm:flex-none"
            >
              <Mic className="h-5 w-5" />
              ابدأ المحادثة الصوتية
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMute}
                className={`inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3 font-['Cairo'] text-sm font-bold transition-colors whitespace-nowrap ${
                  isMuted
                    ? 'bg-[#263329] text-white hover:bg-[#1C261E]'
                    : 'bg-[#FFF4E6] text-[#263329] ring-1 ring-[#F58220]/35 hover:bg-[#FFEAD1]'
                }`}
              >
                {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5 text-[#F58220]" />}
                {isMuted ? 'إلغاء الكتم' : 'كتم الميكروفون'}
              </button>

              {voiceState === 'speaking' && (
                <button
                  type="button"
                  onClick={interruptPlayback}
                  className="inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#FFF4E6] px-5 py-3 font-['Cairo'] text-sm font-bold text-[#E86A0A] ring-1 ring-[#E86A0A]/40 transition-colors hover:bg-[#FFE6C7] whitespace-nowrap"
                >
                  <Hand className="h-5 w-5" />
                  قاطع وتكلم
                </button>
              )}

              <button
                type="button"
                onClick={stopSession}
                className="inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-red-600 px-6 py-3 font-['Cairo'] text-sm font-bold text-white transition-colors hover:bg-red-700 whitespace-nowrap"
              >
                <PhoneOff className="h-5 w-5" />
                إنهاء المكالمة
              </button>
            </>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-[#5A6A5E]">
          تقدر تقاطع ونسني في أي وقت وأنت بتتكلم وهيوقف فوراً ويسمعك. ونسني مساعد ذكاء اصطناعي وليس شخصاً حقيقياً.
        </p>
      </section>

      {/* Live Conversation Transcript & Dynamic Text Turn Panel */}
      <aside className="flex min-h-[480px] flex-col rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8 lg:col-span-5">
        <div className="flex items-center justify-between gap-2 border-b border-[#263329]/8 pb-4">
          <div>
            <h2 className="font-['Cairo'] text-lg font-bold text-[#263329]">نص المحادثة المباشر</h2>
            <p className="text-xs text-[#5A6A5E] tabular-nums">
              {messages.length} رسالة في الجلسة الحالية
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {messages.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={isSignedIn ? onSaveConversation : onRequireSignIn}
                  disabled={isSaving}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#27613D] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1F4F31] disabled:opacity-60 whitespace-nowrap"
                >
                  {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  {isSignedIn ? 'حفظ الملخص' : 'احفظ بحسابك'}
                </button>
                <button
                  type="button"
                  onClick={clearTranscript}
                  aria-label="مسح النص الحالي"
                  className="inline-flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-xl text-[#5A6A5E] transition-colors hover:bg-[#FFF4E6] hover:text-[#263329]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {savedNotice && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#27613D]/10 px-3.5 py-2 text-xs font-medium text-[#27613D]">
            <Check className="h-4 w-4 shrink-0" />
            {savedNotice}
          </div>
        )}

        <div className="my-4 flex-1 space-y-3 overflow-y-auto pl-1 pr-0.5 max-h-[380px]">
          {messages.length === 0 ? (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center px-4 text-center">
              <p className="font-['Cairo'] text-base font-semibold text-[#263329]">
                لسه مفيش كلام متسجل
              </p>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-[#5A6A5E]">
                اسألني صوتاً أو كتابةً في التاريخ، العلوم، الحساب، الطبخ، المعلومات العامة، أو أخبار اليوم وهيرد عليك ونسني باللهجة المصرية.
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const safeSources = (m.sources || []).filter((s) => isSafeHttpUrl(s.url));
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:text-[15px] ${
                      m.role === 'user'
                        ? 'bg-[#FFF4E6] text-[#263329]'
                        : 'bg-[#27613D] text-white'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.text}</p>
                    {m.role === 'assistant' && safeSources.length > 0 && (
                      <div className="mt-2.5 border-t border-white/20 pt-2 text-[11px] leading-relaxed text-white/90">
                        <span className="font-semibold">المصادر: </span>
                        {safeSources.map((src, idx) => (
                          <React.Fragment key={src.url}>
                            {idx > 0 && <span aria-hidden="true"> · </span>}
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 underline decoration-white/50 underline-offset-2 hover:text-white hover:decoration-white"
                            >
                              {src.title || 'مصدر خارجي'}
                              <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                            </a>
                          </React.Fragment>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 px-1 text-[11px] text-[#5A6A5E]">
                    <span>{m.role === 'user' ? userName || 'أنت' : 'ونسني'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{m.source === 'voice' ? 'صوتي' : 'كتابي'}</span>
                    {m.grounded && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#27613D]">بحث موثّق</span>
                      </>
                    )}
                    {m.interrupted && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#E86A0A]">تمت المقاطعة</span>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={transcriptEndRef} />
        </div>

        {/* Dynamic Egyptian Arabic Text + TTS Input */}
        <form onSubmit={handleSubmitText} className="mt-auto flex items-center gap-2 border-t border-[#263329]/8 pt-4">
          <input
            type="text"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="اسأل ونسني أي سؤال (تاريخ، علوم، حساب، طقس...) وهيرد عليك بالصوت"
            className="min-h-[48px] flex-1 rounded-2xl bg-[#FFF8EF] px-4 py-2.5 text-sm text-[#263329] placeholder:text-[#5A6A5E]/75 ring-1 ring-[#263329]/12 transition-colors focus:bg-white focus:ring-[#F58220] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draftText.trim() || voiceState === 'thinking' || voiceState === 'generating'}
            aria-label="إرسال الرسالة"
            className="inline-flex h-[48px] w-[48px] shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-[#F58220] text-white transition-colors hover:bg-[#E86A0A] disabled:opacity-45"
          >
            <Send className="h-5 w-5" />
          </button>
        </form>
      </aside>
    </div>
  );
};
