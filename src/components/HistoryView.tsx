import React, { useState } from 'react';
import { Trash2, MessageSquare, Search, Lock } from 'lucide-react';
import type { ConversationRecord, TranscriptMessage } from '../types/wansny';

interface HistoryViewProps {
  conversations: ConversationRecord[];
  isSignedIn: boolean;
  isLoading: boolean;
  onRequireSignIn: () => void;
  onLoadMessages: (convId: string) => Promise<TranscriptMessage[]>;
  onDelete: (convId: string) => Promise<void>;
  onStartVoice: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  conversations,
  isSignedIn,
  isLoading,
  onRequireSignIn,
  onLoadMessages,
  onDelete,
  onStartVoice,
}) => {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ConversationRecord | null>(null);
  const [selectedMsgs, setSelectedMsgs] = useState<TranscriptMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const filtered = conversations.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return c.title.toLowerCase().includes(q) || c.summary.toLowerCase().includes(q);
  });

  const handleSelect = async (conv: ConversationRecord) => {
    setSelected(conv);
    setLoadingMsgs(true);
    try {
      const msgs = await onLoadMessages(conv.id);
      setSelectedMsgs(msgs);
    } finally {
      setLoadingMsgs(false);
    }
  };

  if (!isSignedIn) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl bg-white p-10 text-center shadow-sm ring-1 ring-[#263329]/8">
        <Lock className="mx-auto h-12 w-12 text-[#F58220]" />
        <h1 className="mt-4 font-['Cairo'] text-2xl font-bold text-[#263329]">سجل المحادثات محمي بحسابك</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5A6A5E]">
          سجّل دخولك بحساب Google لحفظ محادثاتك وملخصاتها بأمان واسترجاعها من أي جهاز.
        </p>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="mt-6 inline-flex min-h-[52px] cursor-pointer items-center justify-center rounded-2xl bg-[#F58220] px-7 py-3 font-['Cairo'] text-base font-bold text-white transition-colors hover:bg-[#E86A0A]"
        >
          تسجيل الدخول بحساب Google
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-['Cairo'] text-2xl font-bold text-[#263329] sm:text-3xl">سجل المحادثات</h1>
          <p className="mt-1 text-sm text-[#5A6A5E]">
            {conversations.length} محادثة محفوظة بأمان في حسابك
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#5A6A5E]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث في العناوين أو الملخص..."
            className="min-h-[46px] w-full rounded-2xl bg-white pr-10 pl-4 text-sm text-[#263329] ring-1 ring-[#263329]/12 focus:ring-[#F58220] focus:outline-none"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-2xl bg-white/70 ring-1 ring-[#263329]/6" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm ring-1 ring-[#263329]/8">
          <MessageSquare className="mx-auto h-10 w-10 text-[#F58220]/70" />
          <h2 className="mt-3 font-['Cairo'] text-xl font-bold text-[#263329]">لا توجد محادثات محفوظة</h2>
          <p className="mt-2 text-sm text-[#5A6A5E]">
            ابدأ محادثة صوتية مع ونسني واضغط «حفظ الملخص» لتظهر هنا.
          </p>
          <button
            type="button"
            onClick={onStartVoice}
            className="mt-5 inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-2xl bg-[#F58220] px-6 py-2.5 font-['Cairo'] text-sm font-bold text-white hover:bg-[#E86A0A]"
          >
            ابدأ محادثة الآن
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {filtered.map((conv) => (
              <div
                key={conv.id}
                className={`rounded-2xl bg-white p-5 shadow-sm ring-1 transition-all ${
                  selected?.id === conv.id ? 'ring-2 ring-[#F58220]' : 'ring-[#263329]/8 hover:ring-[#F58220]/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelect(conv)}
                  className="w-full cursor-pointer text-right"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-['Cairo'] text-base font-bold text-[#263329]">{conv.title}</h3>
                    <span className="shrink-0 text-[11px] text-[#5A6A5E] tabular-nums">
                      {new Date(conv.startedAt).toLocaleDateString('ar-EG')}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm text-[#5A6A5E]">{conv.summary}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#5A6A5E]">
                    <span>{conv.mood}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{conv.messageCount} رسالة</span>
                    <span aria-hidden="true">·</span>
                    <span>{conv.sharedWithFamily ? 'متاح ملخصه للعائلة' : 'خاص بك فقط'}</span>
                  </div>
                </button>
                <div className="mt-3 flex justify-end border-t border-[#263329]/6 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onDelete(conv.id);
                      if (selected?.id === conv.id) {
                        setSelected(null);
                        setSelectedMsgs([]);
                      }
                    }}
                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8 lg:col-span-7">
            {!selected ? (
              <div className="flex h-64 items-center justify-center text-sm text-[#5A6A5E]">
                اختر محادثة من القائمة لعرض نصها الكامل.
              </div>
            ) : (
              <div>
                <h2 className="font-['Cairo'] text-xl font-bold text-[#263329]">{selected.title}</h2>
                <p className="mt-1 text-sm text-[#5A6A5E]">{selected.summary}</p>
                <div className="mt-5 space-y-3 border-t border-[#263329]/8 pt-5 max-h-[420px] overflow-y-auto">
                  {loadingMsgs ? (
                    <p className="text-sm text-[#5A6A5E]">جاري تحميل الرسائل...</p>
                  ) : selectedMsgs.length === 0 ? (
                    <p className="text-sm text-[#5A6A5E]">لا توجد رسائل نصية محفوظة لهذه الجلسة.</p>
                  ) : (
                    selectedMsgs.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          m.role === 'user'
                            ? 'bg-[#FFF4E6] text-[#263329]'
                            : 'bg-[#27613D]/10 text-[#263329]'
                        }`}
                      >
                        <div className="mb-1 text-[11px] font-bold text-[#5A6A5E]">
                          {m.role === 'user' ? 'أنت' : 'ونسني'}
                          {m.interrupted ? ' · تمت المقاطعة' : ''}
                        </div>
                        {m.text}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
