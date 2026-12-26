import React from 'react';
import {
  Mic,
  History,
  Users,
  SlidersHorizontal,
  AudioWaveform,
  FlaskConical,
  HelpCircle,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import {
  OFFICIAL_LOGO_URL,
  type AppView,
  type ConversationRecord,
  type IntegrationsStatusResponse,
} from '../types/wansny';

interface DashboardHomeProps {
  userName: string;
  onNavigate: (view: AppView) => void;
  onQuickPrompt: (promptText: string) => void;
  recentConversations: ConversationRecord[];
  integrationsStatus: IntegrationsStatusResponse | null;
  onReplayIntro: () => void;
}

const QUICK_PROMPTS = [
  { label: 'عامل إيه يا ونسني النهارده؟', subtitle: 'بداية دردشة ودودة' },
  { label: 'أنا زهقان شوية ومحتاج ندردش', subtitle: 'ونس وفضفضة هادية' },
  { label: 'احكيلي حكاية مصرية قصيرة لطيفة', subtitle: 'قصة مريحة قبل النوم' },
  { label: 'قولي نصيحة بسيطة لصحتي وراحتي اليوم', subtitle: 'تذكير يومي دافئ' },
];

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  userName,
  onNavigate,
  onQuickPrompt,
  recentConversations,
  integrationsStatus,
  onReplayIntro,
}) => {
  const formattedDate = new Intl.DateTimeFormat('ar-EG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const geminiReady = integrationsStatus?.integrations?.geminiLive?.configured;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
      {/* Primary Hero Section — One Dominant Visual Anchor */}
      <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-[#263329]/8">
        <div className="grid grid-cols-1 items-stretch gap-8 p-6 sm:p-10 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#5A6A5E]">
              <span>{formattedDate}</span>
              <span aria-hidden="true">·</span>
              <span>
                {geminiReady === true
                  ? 'المحرك الصوتي الفوري جاهز'
                  : geminiReady === false
                  ? 'المحرك الصوتي غير مهيأ بعد'
                  : 'جاري التحقق من جاهزية الصوت'}
              </span>
            </div>

            <h1 className="mt-3 font-['Cairo'] text-3xl font-extrabold leading-tight text-[#263329] sm:text-4xl lg:text-[2.6rem]">
              {userName ? `أهلاً وسهلاً يا ${userName}` : 'أهلاً وسهلاً بيك في ونسني'}
            </h1>

            <p className="mt-3 max-w-xl text-base leading-relaxed text-[#5A6A5E] sm:text-lg">
              ونسني.. سلامة وراحة وحياة. رفيقك الصوتي الذكي باللهجة المصرية جاهز يسمعك بصبر، يفهم كلامك، ويرد عليك بصوت طبيعي ودافئ في أي وقت.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('voice')}
                className="inline-flex min-h-[56px] cursor-pointer items-center justify-center gap-3 rounded-2xl bg-[#F58220] px-8 py-3.5 font-['Cairo'] text-lg font-bold text-white shadow-[0_10px_28px_rgba(245,130,32,0.28)] transition-all hover:bg-[#E86A0A] whitespace-nowrap"
              >
                <Mic className="h-6 w-6" />
                اتكلم مع ونسني دلوقتي
              </button>

              <button
                type="button"
                onClick={onReplayIntro}
                className="inline-flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3 font-['Cairo'] text-sm font-bold text-[#27613D] ring-1 ring-[#27613D]/25 transition-colors hover:bg-[#27613D]/6 whitespace-nowrap"
              >
                إعادة عرض المقدمة
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl bg-[#FFF8EF] p-6 sm:p-8 lg:col-span-5">
            <img
              src={OFFICIAL_LOGO_URL}
              alt="الشعار الرسمي لمنصة ونسني"
              referrerPolicy="no-referrer"
              className="wansny-logo-blend h-auto w-56 max-w-full object-contain sm:w-64"
            />
            <p className="mt-3 text-center text-sm font-medium text-[#27613D]">
              محادثة مستمرة مع إمكانية المقاطعة الطبيعية
            </p>
          </div>
        </div>
      </section>

      {/* Quick Conversation Starters (Real AI Turns, Not Hardcoded Replies) */}
      <section className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-['Cairo'] text-xl font-bold text-[#263329]">ابدأ دردشة بضغطة واحدة</h2>
            <p className="mt-1 text-sm text-[#5A6A5E]">
              اختر أي جملة علشان يفتح ونسني معاك حوار مصري حقيقي وفوري بالصوت.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_PROMPTS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onQuickPrompt(item.label)}
              className="group flex min-h-[104px] cursor-pointer flex-col justify-between rounded-2xl bg-white p-5 text-right shadow-sm ring-1 ring-[#263329]/8 transition-all hover:bg-[#FFFDF9] hover:ring-[#F58220]/45"
            >
              <span className="font-['Cairo'] text-[15px] font-bold leading-snug text-[#263329]">
                «{item.label}»
              </span>
              <div className="mt-3 flex items-center justify-between text-xs text-[#5A6A5E]">
                <span>{item.subtitle}</span>
                <ArrowLeft className="h-4 w-4 text-[#F58220] transition-transform group-hover:-translate-x-1" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Main Platform Modules */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[
          {
            id: 'history' as AppView,
            title: 'سجل المحادثات',
            description: 'راجع ملخصات جلساتك السابقة واحذف أو صدّر ما تريد في أي وقت.',
            icon: History,
            accent: '#F58220',
          },
          {
            id: 'family' as AppView,
            title: 'لوحة العائلة ومقدم الرعاية',
            description: 'تابع حالة الاتصال، الملخصات المسموح بها، ومعلومات الطوارئ بخصوصية كاملة.',
            icon: Users,
            accent: '#27613D',
          },
          {
            id: 'studio' as AppView,
            title: 'استوديو الصوت (ElevenLabs)',
            description: 'حلّل جودة عينة صوتية، سجّل الموافقة الصريحة، وجرّب نطق النصوص العربية.',
            icon: AudioWaveform,
            accent: '#E86A0A',
          },
          {
            id: 'testing' as AppView,
            title: 'مركز اختبار الصوت (ISEF)',
            description: 'اختبارات فنية حقيقية للميكروفون، اللهجة المصرية، السياق، المقاطعة، واسترداد الاتصال.',
            icon: FlaskConical,
            accent: '#27613D',
          },
          {
            id: 'settings' as AppView,
            title: 'إعدادات الصوت والملف الشخصي',
            description: 'خصّص اسمك ونبرة ونسني والصوت المفضل وخيارات الخصوصية والموافقة.',
            icon: SlidersHorizontal,
            accent: '#F58220',
          },
          {
            id: 'help' as AppView,
            title: 'المساعدة والدعم والإرشاد',
            description: 'شرح مبسط لاستخدام ونسني خطوة بخطوة لكبار السن وأفراد الأسرة.',
            icon: HelpCircle,
            accent: '#27613D',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onNavigate(card.id)}
              className="group flex cursor-pointer flex-col items-start rounded-2xl bg-white p-6 text-right shadow-sm ring-1 ring-[#263329]/8 transition-all hover:ring-[#F58220]/40"
            >
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ backgroundColor: `${card.accent}14`, color: card.accent }}
              >
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-['Cairo'] text-lg font-bold text-[#263329]">{card.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5A6A5E]">{card.description}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#E86A0A]">
                افتح القسم
                <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />
              </span>
            </button>
          );
        })}
      </section>

      {/* Recent Conversations & Privacy Note */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8 lg:col-span-8">
          <div className="flex items-center justify-between gap-2 border-b border-[#263329]/8 pb-4">
            <h2 className="font-['Cairo'] text-lg font-bold text-[#263329]">أحدث المحادثات المحفوظة</h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="cursor-pointer text-xs font-bold text-[#E86A0A] hover:underline whitespace-nowrap"
            >
              عرض الكل
            </button>
          </div>
          {recentConversations.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#5A6A5E]">
              لم تُحفظ محادثات بعد. ابدأ أول دردشة مع ونسني واحفظ ملخصها في حسابك.
            </p>
          ) : (
            <ul className="divide-y divide-[#263329]/8">
              {recentConversations.slice(0, 3).map((conv) => (
                <li key={conv.id} className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <p className="font-['Cairo'] text-base font-bold text-[#263329]">{conv.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-sm text-[#5A6A5E]">
                      {conv.summary || 'دردشة صوتية مع ونسني'}
                    </p>
                  </div>
                  <div className="shrink-0 text-left text-xs text-[#5A6A5E] tabular-nums">
                    <div>{new Date(conv.startedAt).toLocaleDateString('ar-EG')}</div>
                    <div>{conv.messageCount} رسالة</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-3xl bg-[#27613D] p-6 text-white shadow-sm lg:col-span-4">
          <div>
            <ShieldCheck className="h-9 w-9 text-[#FFE3C4]" />
            <h2 className="mt-4 font-['Cairo'] text-xl font-bold">الخصوصية أولاً</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/88">
              لا يتم تخزين الصوت الخام افتراضياً، ولا تُشارك أي ملخصات مع العائلة إلا بموافقة صريحة من المستخدم. جميع المفاتيح السرية محفوظة على الخادم فقط.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="mt-6 inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-2xl bg-white px-5 py-2.5 font-['Cairo'] text-sm font-bold text-[#27613D] transition-colors hover:bg-[#FFF8EF]"
          >
            إدارة الموافقة والخصوصية
          </button>
        </div>
      </section>
    </div>
  );
};
